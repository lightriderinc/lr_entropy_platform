import { unstable_cache } from "next/cache";
import { db } from "@/lib/db";
import { POOL_OPTIONS } from "@/lib/entropy/modes";
import { getReceiptPublicKey } from "@/lib/receipts/publicKey";
import { getPoolInventory, type PoolInventory } from "@/lib/sources/egress";
import { getSourceDetails, type SourceDetail } from "@/lib/sources/ems";

// Server-only. Everything the Dashboard analytics section reads. EMS and the
// database are only ever called from here (never from the browser), and each
// read is cached for REVALIDATE_S. A failed read returns null, so one outage
// never takes the page down.

const REVALIDATE_S = 60;
const HISTORY_MS = 24 * 60 * 60 * 1000;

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

/** One SourceSnapshot row, made cache-safe (ms timestamp; no BigInt). */
export type QualityPoint = { t: number; sourceId: string; quality: number; active: boolean };
/** One PoolSnapshot row, made cache-safe. */
export type PoolPoint = { t: number; poolId: string; bytes: number };

const cachedQualityHistory = unstable_cache(
  async (): Promise<QualityPoint[]> => {
    const rows = await db.sourceSnapshot.findMany({
      where: { takenAt: { gte: new Date(Date.now() - HISTORY_MS) } },
      select: { takenAt: true, sourceId: true, qualityScore: true, status: true, enabled: true },
      orderBy: { takenAt: "asc" },
    });
    return rows.map((r) => ({
      t: r.takenAt.getTime(),
      sourceId: r.sourceId,
      quality: r.qualityScore,
      active: r.status === "online" && r.enabled,
    }));
  },
  ["dashboard:quality-history"],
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

/** Every dashboard read at once, plus the time they were made (for "last seen"). */
export async function loadDashboard() {
  const [sources, pools, signingAlg, qualityHistory, poolHistory] = await Promise.all([
    getLiveSources(),
    getLivePools(),
    getSigningAlg(),
    getQualityHistory(),
    getPoolHistory(),
  ]);
  return { sources, pools, signingAlg, qualityHistory, poolHistory, now: Date.now() };
}
