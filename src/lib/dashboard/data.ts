import { Prisma } from "@prisma/client";
import { unstable_cache } from "next/cache";
import { db } from "@/lib/db";
import { sourceKind } from "@/lib/dashboard/format";
import { POOL_OPTIONS } from "@/lib/entropy/modes";
import { receiptPoolKey } from "@/lib/receipts/pools";
import { getReceiptPublicKey } from "@/lib/receipts/publicKey";
import {
  isValidPoolBytes,
  latestSourceSnapshot,
  latestValidPools,
  snapshotIfDue,
  validPools,
} from "@/lib/snapshots/store";
import { getPoolInventory, type PoolInventory } from "@/lib/sources/egress";
import { getSourceDetails, type SourceDetail } from "@/lib/sources/ems";

// Server-only. Everything the Analytics, Dashboard and Sources pages read.
// EMS and the database are only ever called from here (never from the
// browser), and each read is cached server-side.
//
// Failure is never zero. Live EMS reads carry the time they were fetched, so
// a copy is judged as of that moment (a source whose heartbeat was recent
// when fetched is still online in that copy). Layers, in order:
//   1. the server cache (fresh enough),
//   2. a direct EMS read (which also writes a snapshot when one is due),
//   3. the last good cached copy, or the newest DB snapshot, whichever is newer.
// An empty or implausible EMS answer counts as a failure and is never cached.
// Only a deployment with no good read and no snapshot ever returns null.

const REVALIDATE_S = 60;
/** Live EMS reads revalidate this often (stale-while-revalidate). */
const LIVE_REVALIDATE_S = 30;
/** A cached live read older than this is refreshed before use; if that fails, it is still served. */
const LIVE_MAX_AGE_MS = 2 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const HISTORY_MS = DAY_MS;
const DRAW_WINDOW_DAYS = 30;

/** The tier pools charted, in display order. */
const TIER_POOL_IDS = POOL_OPTIONS.map((p) => p.poolId);

/** Waits for `work` at most `ms`; it carries on in the background after that. Never throws. */
async function boundedWait(work: Promise<void>, ms: number): Promise<void> {
  await Promise.race([work.catch(() => {}), new Promise<void>((r) => setTimeout(r, ms))]);
}

/** How long a page read waits on an opportunistic snapshot write. */
const SNAPSHOT_WAIT_MS = 2_000;

async function orNull<T>(label: string, read: () => Promise<T>): Promise<T | null> {
  try {
    return await read();
  } catch (err) {
    console.error(`[dashboard] ${label}`, err);
    return null;
  }
}

/** A good live EMS read (or a snapshot standing in for one) and when it was taken. A failed read is null. */
export type LiveRead<T> = { data: T; fetchedAt: number };

/**
 * A live EMS read through the layers above. `accept` returns the usable data
 * or throws when the answer is empty or implausible; `onFresh` runs after a
 * good fetch (snapshots); `persisted` reads the newest DB snapshot.
 */
function liveRead<T>(
  label: string,
  key: string,
  opts: {
    read: () => Promise<T>;
    accept: (data: T) => T;
    onFresh: (data: T) => Promise<void>;
    persisted: () => Promise<LiveRead<T> | null>;
  },
) {
  const fetchNow = async (): Promise<LiveRead<T>> => {
    const data = opts.accept(await opts.read());
    const fetchedAt = Date.now();
    await opts.onFresh(data);
    return { data, fetchedAt };
  };
  const cached = unstable_cache(fetchNow, [key], { revalidate: LIVE_REVALIDATE_S });
  return async (): Promise<LiveRead<T> | null> => {
    let lastGood: LiveRead<T> | null = null;
    // A throw here means the cache had nothing and its own fresh fetch just
    // failed: don't hit EMS again in the same request, go to the snapshot.
    let justFailed = false;
    try {
      lastGood = await cached();
    } catch (err) {
      justFailed = true;
      console.error(`[dashboard] ${label}`, err);
    }
    if (lastGood && Date.now() - lastGood.fetchedAt <= LIVE_MAX_AGE_MS) return lastGood;
    if (!justFailed) {
      try {
        return await fetchNow();
      } catch (err) {
        console.error(`[dashboard] ${label}`, err);
      }
    }
    const snapshot = await orNull(`${label} (snapshot)`, opts.persisted);
    if (!snapshot) return lastGood;
    if (!lastGood) return snapshot;
    return snapshot.fetchedAt > lastGood.fetchedAt ? snapshot : lastGood;
  };
}

export const getLiveSources = liveRead<SourceDetail[]>("sources", "dashboard:sources:v3", {
  read: getSourceDetails,
  accept: (rows) => {
    if (!Array.isArray(rows) || rows.length === 0) throw new Error("EMS returned no sources");
    return rows;
  },
  onFresh: (rows) => boundedWait(snapshotIfDue("sources", rows), SNAPSHOT_WAIT_MS),
  persisted: latestSourceSnapshot,
});

export const getLivePools = liveRead<PoolInventory[]>("pools", "dashboard:pools:v3", {
  read: getPoolInventory,
  // Out-of-range levels (pool_fastest's wraparound) are dropped here; that
  // pool then falls back to its last valid snapshot in loadDashboard.
  accept: (pools) => {
    const valid = Array.isArray(pools) ? validPools(pools) : [];
    if (valid.length === 0) throw new Error("EMS returned no valid pool levels");
    return valid;
  },
  onFresh: (pools) => boundedWait(snapshotIfDue("pools", pools), SNAPSHOT_WAIT_MS),
  persisted: async () => {
    const rows = await latestValidPools(TIER_POOL_IDS);
    if (!rows.length) return null;
    return {
      data: rows.map(({ pool_id, bytes_available }) => ({ pool_id, bytes_available })),
      fetchedAt: Math.max(...rows.map((r) => r.takenAt)),
    };
  },
});

/** Live tier pool levels, with any tier pool missing or invalid live filled from its last valid snapshot. */
async function poolsWithFallback(live: PoolInventory[] | null): Promise<PoolInventory[] | null> {
  const have = new Set((live ?? []).map((p) => p.pool_id));
  const missing = TIER_POOL_IDS.filter((id) => !have.has(id));
  if (!missing.length) return live;
  const filled = await orNull("pool fallback", () => latestValidPools(missing));
  const merged = [
    ...(live ?? []),
    ...(filled ?? []).map(({ pool_id, bytes_available }) => ({ pool_id, bytes_available })),
  ];
  return merged.length ? merged : live;
}

const cachedSigningAlg = unstable_cache(
  async () => (await getReceiptPublicKey()).signatureAlg,
  ["dashboard:signing-alg"],
  { revalidate: REVALIDATE_S },
);
export const getSigningAlg = () => orNull<string>("signing algorithm", cachedSigningAlg);

/** One SourceSnapshot row, made cache-safe (ms timestamp; no BigInt). `bytes` is cumulative. */
export type QualityPoint = { t: number; sourceId: string; quality: number; active: boolean; bytes: number };
/** One PoolSnapshot row, made cache-safe. */
export type PoolPoint = { t: number; poolId: string; bytes: number };

/**
 * Start of the history window: 24 h back from the newest snapshot (normally
 * moments ago), so the charts keep the last day of data even if snapshots
 * have stopped. null when the table has no rows yet.
 */
function historyStart(newest: { takenAt: Date } | null): Date | null {
  return newest ? new Date(newest.takenAt.getTime() - HISTORY_MS) : null;
}

const newestFirst = { orderBy: { takenAt: "desc" as const }, select: { takenAt: true } };

const cachedQualityHistory = unstable_cache(
  async (): Promise<QualityPoint[]> => {
    const since = historyStart(await db.sourceSnapshot.findFirst(newestFirst));
    if (!since) return [];
    const rows = await db.sourceSnapshot.findMany({
      where: { takenAt: { gte: since } },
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
  ["dashboard:source-history:v2"],
  { revalidate: REVALIDATE_S },
);

const cachedPoolHistory = unstable_cache(
  async (): Promise<PoolPoint[]> => {
    const since = historyStart(await db.poolSnapshot.findFirst(newestFirst));
    if (!since) return [];
    const rows = await db.poolSnapshot.findMany({
      where: { takenAt: { gte: since }, poolId: { in: TIER_POOL_IDS } },
      select: { takenAt: true, poolId: true, bytesAvailable: true },
      orderBy: { takenAt: "asc" },
    });
    return rows
      .map((r) => ({ t: r.takenAt.getTime(), poolId: r.poolId, bytes: Number(r.bytesAvailable) }))
      .filter((p) => isValidPoolBytes(p.bytes));
  },
  ["dashboard:pool-history:v2"],
  { revalidate: REVALIDATE_S },
);

export const getQualityHistory = () => orNull<QualityPoint[]>("quality history", cachedQualityHistory);
export const getPoolHistory = () => orNull<PoolPoint[]>("pool history", cachedPoolHistory);

/**
 * Per-source quality from this site's own receipts: the quality_score EMS
 * signed into each draw, averaged per source per 10 minutes over the last
 * 24 h. Only receipts with exactly one contributing source are used (single
 * source draws, or a pool draw one source served): a blend's score is the
 * minimum across its sources, not any one source's.
 */
export type ReceiptQualityPoint = { t: number; sourceId: string; quality: number };

const RECEIPT_BUCKET_S = 600;

const cachedReceiptQuality = unstable_cache(
  async (): Promise<ReceiptQualityPoint[]> => {
    const since = new Date(Date.now() - HISTORY_MS);
    const rows = await db.$queryRaw<{ t: number; source_id: string; quality: number }[]>`
      SELECT (floor(extract(epoch FROM r.created_at) / ${RECEIPT_BUCKET_S}) * ${RECEIPT_BUCKET_S} * 1000)::float8 AS t,
             r.contributing_sources[1] AS source_id,
             AVG((r.signed_json::jsonb ->> 'quality_score')::float8)::float8 AS quality
      FROM "entropy"."receipts" r
      WHERE r.created_at >= ${since}
        AND cardinality(r.contributing_sources) = 1
        AND jsonb_typeof(r.signed_json::jsonb -> 'quality_score') = 'number'
      GROUP BY 1, 2
      ORDER BY 1`;
    return rows.map((r) => ({ t: r.t, sourceId: r.source_id, quality: r.quality }));
  },
  ["dashboard:receipt-quality"],
  { revalidate: REVALIDATE_S },
);

export const getReceiptQuality = () => orNull<ReceiptQualityPoint[]>("receipt quality", cachedReceiptQuality);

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

/** Simulated sources are never shown on the dashboard. */
const isSimulated = (sourceId: string, sourceType = "") => sourceKind(sourceType, sourceId) === "Simulated";

/**
 * Every dashboard read at once. `now` is render time (for "x min ago");
 * `sourcesAt` is when the source list was fetched from EMS, the moment its
 * statuses must be judged at. null fields mean the read failed.
 */
export async function loadDashboard() {
  const [liveRead, poolsRead, signingAlg, qualityHistory, poolHistory, receiptQuality] = await Promise.all([
    getLiveSources(),
    getLivePools(),
    getSigningAlg(),
    getQualityHistory(),
    getPoolHistory(),
    getReceiptQuality(),
  ]);
  const now = Date.now();
  const liveSources = liveRead?.data ?? null;
  const pools = await poolsWithFallback(poolsRead?.data ?? null);
  const sourcesAt = liveRead?.fetchedAt ?? null;
  const isStale = (lastSeen: string | null) => {
    const t = lastSeen ? Date.parse(lastSeen) : NaN;
    return Number.isNaN(t) || (sourcesAt ?? now) - t > STALE_MS;
  };
  // Snapshot rows carry no source_type, so also drop ids EMS types as simulated.
  const simIds = new Set(liveSources?.filter((s) => isSimulated(s.sourceId, s.sourceType)).map((s) => s.sourceId));
  const shown = (id: string) => !simIds.has(id) && !isSimulated(id);
  const sources = liveSources?.filter((s) => shown(s.sourceId) && !isStale(s.lastSeen)) ?? null;
  const sourceIds = sources ? new Set(sources.map((s) => s.sourceId)) : null;
  return {
    sources,
    pools: pools?.filter((p) => isValidPoolBytes(Number(p.bytes_available))) ?? null,
    signingAlg,
    qualityHistory: qualityHistory?.filter((p) => shown(p.sourceId) && (!sourceIds || sourceIds.has(p.sourceId))) ?? null,
    poolHistory,
    receiptQuality: receiptQuality?.filter((p) => shown(p.sourceId)) ?? null,
    now,
    sourcesAt,
  };
}
