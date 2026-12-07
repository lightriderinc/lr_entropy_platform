import { Prisma } from "@prisma/client";
import { unstable_cache } from "next/cache";
import { db } from "@/lib/db";
import { sourceKind } from "@/lib/dashboard/format";
import { POOL_OPTIONS } from "@/lib/entropy/modes";
import { receiptPoolKey } from "@/lib/receipts/pools";
import { getReceiptPublicKey } from "@/lib/receipts/publicKey";
import { getPoolInventory, type PoolInventory } from "@/lib/sources/egress";
import { getSourceDetails, type SourceDetail } from "@/lib/sources/ems";

// Server-only. Everything the Dashboard analytics section reads. EMS and the
// database are only ever called from here (never from the browser), and each
// read is cached for REVALIDATE_S. A failed read returns null, so one outage
// never takes the page down.

const REVALIDATE_S = 60;
const DAY_MS = 24 * 60 * 60 * 1000;
const HISTORY_MS = DAY_MS;
const DRAW_WINDOW_DAYS = 30;

/** The tier pools charted, in display order. */
const TIER_POOL_IDS = POOL_OPTIONS.map((p) => p.poolId);

async function orNull<T>(label: string, read: () => Promise<T>): Promise<T | null> {
  try {
    return await read();
  } catch (err) {
    console.error(`[dashboard] ${label}`, err);
    return null;
  }
}

const cachedSources = unstable_cache(getSourceDetails, ["dashboard:sources"], { revalidate: REVALIDATE_S });
const cachedPools = unstable_cache(getPoolInventory, ["dashboard:pools"], { revalidate: REVALIDATE_S });
const cachedSigningAlg = unstable_cache(
  async () => (await getReceiptPublicKey()).signatureAlg,
  ["dashboard:signing-alg"],
  { revalidate: REVALIDATE_S },
);

export const getLiveSources = () => orNull<SourceDetail[]>("sources", cachedSources);
export const getLivePools = () => orNull<PoolInventory[]>("pools", cachedPools);
export const getSigningAlg = () => orNull<string>("signing algorithm", cachedSigningAlg);

/** One SourceSnapshot row, made cache-safe (ms timestamp; no BigInt). `bytes` is cumulative. */
export type QualityPoint = { t: number; sourceId: string; quality: number; active: boolean; bytes: number };
/** One PoolSnapshot row, made cache-safe. */
export type PoolPoint = { t: number; poolId: string; bytes: number };

const cachedQualityHistory = unstable_cache(
  async (): Promise<QualityPoint[]> => {
    const rows = await db.sourceSnapshot.findMany({
      where: { takenAt: { gte: new Date(Date.now() - HISTORY_MS) } },
      select: { takenAt: true, sourceId: true, qualityScore: true, status: true, enabled: true, bytesProduced: true },
      orderBy: { takenAt: "asc" },
    });
    return rows.map((r) => ({
      t: r.takenAt.getTime(),
      sourceId: r.sourceId,
      quality: r.qualityScore,
      active: r.status === "online" && r.enabled,
      bytes: Number(r.bytesProduced),
    }));
  },
  ["dashboard:source-history"],
  { revalidate: REVALIDATE_S },
);

const cachedPoolHistory = unstable_cache(
  async (): Promise<PoolPoint[]> => {
    const rows = await db.poolSnapshot.findMany({
      where: { takenAt: { gte: new Date(Date.now() - HISTORY_MS) }, poolId: { in: TIER_POOL_IDS } },
      select: { takenAt: true, poolId: true, bytesAvailable: true },
      orderBy: { takenAt: "asc" },
    });
    return rows.map((r) => ({ t: r.takenAt.getTime(), poolId: r.poolId, bytes: Number(r.bytesAvailable) }));
  },
  ["dashboard:pool-history"],
  { revalidate: REVALIDATE_S },
);

export const getQualityHistory = () => orNull<QualityPoint[]>("quality history", cachedQualityHistory);
export const getPoolHistory = () => orNull<PoolPoint[]>("pool history", cachedPoolHistory);

/** Entropy this site served (delivered or settled draws), aggregated in SQL. */
export type DrawStats = {
  /** All-time bytes served. */
  totalBytes: number;
  /** Served draws in the last DRAW_WINDOW_DAYS. */
  draws: number;
  /** One entry per UTC day, oldest first, zero-filled. `day` is YYYY-MM-DD. */
  daily: { day: string; bytes: number }[];
  /** Bytes per Receipts-page pool key (lib/receipts/pools.ts) in the window. */
  byKey: { key: string; bytes: number }[];
};

// Raw SQL bypasses Prisma's model mapping, so tables are schema-qualified:
// this app's tables always live in "entropy" (see prisma/schema.prisma).
const SERVED = Prisma.sql`d.status IN ('delivered', 'settled')`;
const SERVED_AT = Prisma.sql`COALESCE(d.delivered_at, d.created_at)`;

const cachedDrawStats = unstable_cache(
  async (): Promise<DrawStats> => {
    const now = Date.now();
    const firstDay = new Date(Math.floor(now / DAY_MS) * DAY_MS - (DRAW_WINDOW_DAYS - 1) * DAY_MS);

    const [total, daily, byPool] = await Promise.all([
      db.$queryRaw<{ bytes: number }[]>`
        SELECT COALESCE(SUM(d.bytes), 0)::float8 AS bytes
        FROM "entropy"."draws" d
        WHERE ${SERVED}`,
      db.$queryRaw<{ day: string; bytes: number; draws: number }[]>`
        SELECT to_char(date_trunc('day', ${SERVED_AT}), 'YYYY-MM-DD') AS day,
               SUM(d.bytes)::float8 AS bytes,
               COUNT(*)::int AS draws
        FROM "entropy"."draws" d
        WHERE ${SERVED} AND ${SERVED_AT} >= ${firstDay}
        GROUP BY 1`,
      db.$queryRaw<{ policy: string; pool_id: string; first_source: string | null; bytes: number }[]>`
        SELECT r.policy,
               r.pool_id,
               CASE WHEN r.policy = 'single_source' THEN r.contributing_sources[1] END AS first_source,
               SUM(d.bytes)::float8 AS bytes
        FROM "entropy"."draws" d
        JOIN "entropy"."receipts" r ON r.draw_id = d.draw_id
        WHERE ${SERVED} AND ${SERVED_AT} >= ${firstDay}
        GROUP BY 1, 2, 3`,
    ]);

    const perDay = new Map(daily.map((r) => [r.day, r]));
    const days = Array.from({ length: DRAW_WINDOW_DAYS }, (_, i) => {
      const day = new Date(firstDay.getTime() + i * DAY_MS).toISOString().slice(0, 10);
      return { day, bytes: perDay.get(day)?.bytes ?? 0 };
    });

    const perKey = new Map<string, number>();
    for (const r of byPool) {
      const key = receiptPoolKey(r.policy, r.pool_id, r.first_source ? [r.first_source] : []);
      perKey.set(key, (perKey.get(key) ?? 0) + r.bytes);
    }

    return {
      totalBytes: total[0]?.bytes ?? 0,
      draws: daily.reduce((n, r) => n + r.draws, 0),
      daily: days,
      byKey: [...perKey].map(([key, bytes]) => ({ key, bytes })),
    };
  },
  ["dashboard:draw-stats"],
  { revalidate: REVALIDATE_S },
);

export const getDrawStats = () => orNull<DrawStats>("draw stats", cachedDrawStats);

/** Sources not seen for this long (or never) are left off the dashboard. */
const STALE_MS = 7 * DAY_MS;
/** EMS reports a sentinel near 2^64 for pools with no fixed size (DRBG-backed). */
const MAX_REAL_POOL_BYTES = 2 ** 50;
const isRealPool = (bytes: number) => Number.isFinite(bytes) && bytes >= 0 && bytes < MAX_REAL_POOL_BYTES;

/** Simulated sources are never shown on the dashboard. */
const isSimulated = (sourceId: string, sourceType = "") => sourceKind(sourceType, sourceId) === "Simulated";

/** Every dashboard read at once, plus the time they were made (for "last seen"). */
export async function loadDashboard() {
  const [liveSources, pools, signingAlg, qualityHistory, poolHistory] = await Promise.all([
    getLiveSources(),
    getLivePools(),
    getSigningAlg(),
    getQualityHistory(),
    getPoolHistory(),
  ]);
  const now = Date.now();
  const isStale = (lastSeen: string | null) => {
    const t = lastSeen ? Date.parse(lastSeen) : NaN;
    return Number.isNaN(t) || now - t > STALE_MS;
  };
  // Snapshot rows carry no source_type, so also drop ids EMS types as simulated.
  const simIds = new Set(liveSources?.filter((s) => isSimulated(s.sourceId, s.sourceType)).map((s) => s.sourceId));
  const shown = (id: string) => !simIds.has(id) && !isSimulated(id);
  const sources = liveSources?.filter((s) => shown(s.sourceId) && !isStale(s.lastSeen)) ?? null;
  const sourceIds = sources ? new Set(sources.map((s) => s.sourceId)) : null;
  return {
    sources,
    pools: pools?.filter((p) => isRealPool(p.bytes_available)) ?? null,
    signingAlg,
    qualityHistory: qualityHistory?.filter((p) => shown(p.sourceId) && (!sourceIds || sourceIds.has(p.sourceId))) ?? null,
    poolHistory: poolHistory?.filter((p) => isRealPool(p.bytes)) ?? null,
    now,
  };
}
