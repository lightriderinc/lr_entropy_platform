import { db } from "@/lib/db";
import type { PoolInventory } from "@/lib/sources/egress";
import type { SourceDetail } from "@/lib/sources/ems";

// Server-only. The SourceSnapshot / PoolSnapshot tables: the one write path
// (used by /api/cron/snapshot and by successful live reads, so snapshots stay
// fresh where no cron runs) and the reads that serve as the persisted
// last-good copy when EMS can't be read.

export const SNAPSHOT_INTERVAL_MS = 10 * 60 * 1000;
export const SNAPSHOT_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Pool levels above this are not real inventory (e.g. pool_fastest's
 * unsigned wraparound near 1.8e19, or the ~2^64 sentinel of DRBG-backed
 * pools): never stored or shown.
 */
export const MAX_VALID_POOL_BYTES = 1024 ** 4; // 1 TiB

export function isValidPoolBytes(n: unknown): n is number {
  return typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= MAX_VALID_POOL_BYTES;
}

export const validPools = (pools: PoolInventory[]) => pools.filter((p) => isValidPoolBytes(Number(p.bytes_available)));

// --- Writes ------------------------------------------------------------------

type Tx = Pick<typeof db, "sourceSnapshot" | "poolSnapshot">;

export async function writeSourceSnapshot(sources: SourceDetail[], takenAt: Date, client: Tx = db): Promise<number> {
  if (!sources.length) return 0;
  const { count } = await client.sourceSnapshot.createMany({
    data: sources.map((s) => ({
      takenAt,
      sourceId: s.sourceId,
      status: s.status,
      enabled: s.enabled,
      qualityScore: s.qualityScore,
      bytesProduced: BigInt(s.bytesProduced),
      cloudJobs: s.cloudJobs,
      autoDisabledReason: s.autoDisabledReason,
    })),
  });
  return count;
}

/** Writes only valid pool levels (see MAX_VALID_POOL_BYTES). */
export async function writePoolSnapshot(pools: PoolInventory[], takenAt: Date, client: Tx = db): Promise<number> {
  const valid = validPools(pools);
  if (!valid.length) return 0;
  const { count } = await client.poolSnapshot.createMany({
    data: valid.map((p) => ({
      takenAt,
      poolId: p.pool_id,
      bytesAvailable: BigInt(Math.trunc(Number(p.bytes_available))),
    })),
  });
  return count;
}

export async function pruneSnapshots(before: Date): Promise<{ sources: number; pools: number }> {
  const [s, p] = await db.$transaction([
    db.sourceSnapshot.deleteMany({ where: { takenAt: { lt: before } } }),
    db.poolSnapshot.deleteMany({ where: { takenAt: { lt: before } } }),
  ]);
  return { sources: s.count, pools: p.count };
}

// --- Opportunistic snapshots -------------------------------------------------

type Kind = "sources" | "pools";

/** Transaction-scoped advisory lock ids, one per table: one writer at a time across instances. */
const LOCK_ID: Record<Kind, number> = { sources: 584_201, pools: 584_202 };
/** After a failed or skipped check, wait this long before asking the DB again. */
const RECHECK_MS = 60 * 1000;

/** Per instance: don't ask the DB again before this time, and share one check between concurrent callers. */
const nextCheckAt: Record<Kind, number> = { sources: 0, pools: 0 };
const inFlight: Partial<Record<Kind, Promise<void>>> = {};

/**
 * After a successful live read: write a snapshot if the newest one is at least
 * SNAPSHOT_INTERVAL_MS old (and prune rows past retention). Throttled per
 * instance, and across instances by a Postgres advisory lock plus the age
 * check inside the same transaction, so concurrent requests never double-write.
 * Never throws: a failed snapshot must not fail the read.
 */
export function snapshotIfDue(kind: "sources", data: SourceDetail[]): Promise<void>;
export function snapshotIfDue(kind: "pools", data: PoolInventory[]): Promise<void>;
export function snapshotIfDue(kind: Kind, data: SourceDetail[] | PoolInventory[]): Promise<void> {
  if (Date.now() < nextCheckAt[kind]) return Promise.resolve();
  const running = inFlight[kind];
  if (running) return running;

  const run = (async () => {
    try {
      const takenAt = new Date();
      const newest = await db.$transaction(async (tx) => {
        const [lock] = await tx.$queryRaw<{ locked: boolean }[]>`SELECT pg_try_advisory_xact_lock(${LOCK_ID[kind]}::bigint) AS locked`;
        if (!lock?.locked) return null; // another instance is writing right now
        const newestFirst = { orderBy: { takenAt: "desc" as const }, select: { takenAt: true } };
        const last =
          kind === "sources"
            ? await tx.sourceSnapshot.findFirst(newestFirst)
            : await tx.poolSnapshot.findFirst(newestFirst);
        if (last && takenAt.getTime() - last.takenAt.getTime() < SNAPSHOT_INTERVAL_MS) return last.takenAt;

        const expired = { where: { takenAt: { lt: new Date(takenAt.getTime() - SNAPSHOT_RETENTION_MS) } } };
        let written: number;
        if (kind === "sources") {
          written = await writeSourceSnapshot(data as SourceDetail[], takenAt, tx);
          await tx.sourceSnapshot.deleteMany(expired);
        } else {
          written = await writePoolSnapshot(data as PoolInventory[], takenAt, tx);
          await tx.poolSnapshot.deleteMany(expired);
        }
        return written ? takenAt : null;
      });
      nextCheckAt[kind] = newest ? newest.getTime() + SNAPSHOT_INTERVAL_MS : Date.now() + RECHECK_MS;
    } catch (err) {
      console.error(`[snapshots] opportunistic ${kind} snapshot failed`, err);
      nextCheckAt[kind] = Date.now() + RECHECK_MS;
    } finally {
      delete inFlight[kind];
    }
  })();
  inFlight[kind] = run;
  return run;
}

// --- Persisted last-good reads -----------------------------------------------

/**
 * The newest source snapshot as SourceDetail rows, judged as of its takenAt.
 * Snapshots don't keep last_seen, source_type, batch size or budget: the
 * heartbeat is taken as the snapshot time (so EMS's own status decides),
 * and the kind is inferred from the id downstream.
 */
export async function latestSourceSnapshot(): Promise<{ data: SourceDetail[]; fetchedAt: number } | null> {
  const last = await db.sourceSnapshot.findFirst({ orderBy: { takenAt: "desc" }, select: { takenAt: true } });
  if (!last) return null;
  const rows = await db.sourceSnapshot.findMany({ where: { takenAt: last.takenAt } });
  if (!rows.length) return null;
  const seen = last.takenAt.toISOString();
  return {
    fetchedAt: last.takenAt.getTime(),
    data: rows.map((r) => ({
      sourceId: r.sourceId,
      sourceType: "",
      status: r.status,
      lastSeen: seen,
      qualityScore: r.qualityScore,
      enabled: r.enabled,
      bytesProduced: Number(r.bytesProduced),
      cloudJobs: r.cloudJobs,
      budgetCapBytes: null,
      autoDisabledReason: r.autoDisabledReason,
      backstopPool: null,
      batchBytes: null,
    })),
  };
}

/** Each listed pool's newest valid level, with when it was taken. Pools never snapshotted are absent. */
export async function latestValidPools(poolIds: string[]): Promise<(PoolInventory & { takenAt: number })[]> {
  if (!poolIds.length) return [];
  const rows = await db.$queryRaw<{ pool_id: string; bytes: number; taken_at: Date }[]>`
    SELECT DISTINCT ON (p.pool_id) p.pool_id, p.bytes_available::float8 AS bytes, p.taken_at
    FROM "entropy"."pool_snapshots" p
    WHERE p.pool_id = ANY(${poolIds})
      AND p.bytes_available BETWEEN 0 AND ${MAX_VALID_POOL_BYTES}
    ORDER BY p.pool_id, p.taken_at DESC`;
  return rows.map((r) => ({ pool_id: r.pool_id, bytes_available: r.bytes, takenAt: r.taken_at.getTime() }));
}
