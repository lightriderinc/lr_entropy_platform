import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSourceDetails } from "@/lib/sources/ems";
import { getPoolInventory } from "@/lib/sources/egress";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

/** True when the request carries `Authorization: Bearer <CRON_SECRET>`. */
function authorized(request: Request, secret: string): boolean {
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

type Side = { ok: true; rows: number } | { ok: false; error: string };

function failure(err: unknown): Side {
  return { ok: false, error: err instanceof Error ? err.message : String(err) };
}

/**
 * GET /api/cron/snapshot  (Authorization: Bearer $CRON_SECRET)
 *
 * Vercel Cron, every 10 minutes (vercel.json). EMS keeps no history, so this
 * records one SourceSnapshot per registered source and one PoolSnapshot per
 * pool ring, all with the same takenAt, then prunes rows older than 30 days.
 * The two sides are independent: if EMS admin or the egress is down (or one
 * write fails), the other side is still saved. Any failure returns 502 so it
 * shows in the cron logs; the rows that could be saved are kept.
 */
export async function GET(request: Request) {
  const secret = (process.env.CRON_SECRET ?? "").trim();
  if (!secret) {
    console.error("[cron/snapshot] CRON_SECRET is not set; refusing to run");
    return NextResponse.json({ error: "CRON_SECRET not configured" }, { status: 500 });
  }
  if (!authorized(request, secret)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const takenAt = new Date();
  const [sourcesRes, poolsRes] = await Promise.allSettled([getSourceDetails(), getPoolInventory()]);

  let sources: Side;
  if (sourcesRes.status === "rejected") {
    sources = failure(sourcesRes.reason);
  } else {
    try {
      const { count } = await db.sourceSnapshot.createMany({
        data: sourcesRes.value.map((s) => ({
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
      sources = { ok: true, rows: count };
    } catch (err) {
      sources = failure(err);
    }
  }

  let pools: Side;
  if (poolsRes.status === "rejected") {
    pools = failure(poolsRes.reason);
  } else {
    try {
      const { count } = await db.poolSnapshot.createMany({
        // EMS reports a sentinel near 2^64 for DRBG-backed pools (no fixed
        // size); it overflows BIGINT and isn't a real inventory, so skip it.
        data: poolsRes.value.filter((p) => Number(p.bytes_available) < 2 ** 50).map((p) => ({
          takenAt,
          poolId: p.pool_id,
          bytesAvailable: BigInt(Math.max(0, Math.trunc(Number(p.bytes_available) || 0))),
        })),
      });
      pools = { ok: true, rows: count };
    } catch (err) {
      pools = failure(err);
    }
  }

  const cutoff = new Date(takenAt.getTime() - RETENTION_MS);
  let pruned: { sources: number; pools: number } | { error: string };
  try {
    const [s, p] = await db.$transaction([
      db.sourceSnapshot.deleteMany({ where: { takenAt: { lt: cutoff } } }),
      db.poolSnapshot.deleteMany({ where: { takenAt: { lt: cutoff } } }),
    ]);
    pruned = { sources: s.count, pools: p.count };
  } catch (err) {
    pruned = { error: err instanceof Error ? err.message : String(err) };
  }

  const ok = sources.ok && pools.ok && !("error" in pruned);
  if (!ok) console.error("[cron/snapshot]", JSON.stringify({ sources, pools, pruned }));
  return NextResponse.json(
    { takenAt: takenAt.toISOString(), sources, pools, pruned },
    { status: ok ? 200 : 502 },
  );
}
