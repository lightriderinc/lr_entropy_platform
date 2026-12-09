import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import {
  pruneSnapshots,
  SNAPSHOT_RETENTION_MS,
  writePoolSnapshot,
  writeSourceSnapshot,
} from "@/lib/snapshots/store";
import { getSourceDetails } from "@/lib/sources/ems";
import { getPoolInventory } from "@/lib/sources/egress";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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
 * pool ring with a valid level, all with the same takenAt, then prunes rows
 * older than 30 days. Successful page reads also write snapshots when this
 * hasn't run for 10 minutes (lib/snapshots/store.ts snapshotIfDue).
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
      sources = { ok: true, rows: await writeSourceSnapshot(sourcesRes.value, takenAt) };
    } catch (err) {
      sources = failure(err);
    }
  }

  let pools: Side;
  if (poolsRes.status === "rejected") {
    pools = failure(poolsRes.reason);
  } else {
    try {
      // Only valid levels are stored (see MAX_VALID_POOL_BYTES).
      pools = { ok: true, rows: await writePoolSnapshot(poolsRes.value, takenAt) };
    } catch (err) {
      pools = failure(err);
    }
  }

  let pruned: { sources: number; pools: number } | { error: string };
  try {
    pruned = await pruneSnapshots(new Date(takenAt.getTime() - SNAPSHOT_RETENTION_MS));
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
