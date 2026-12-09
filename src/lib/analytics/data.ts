import type { BarDatum } from "@/components/dashboard/CategoryBarChart";
import type { ChartRow, ChartSeries } from "@/components/dashboard/TimeSeriesChart";
import { KIND_COLORS, SERIES_COLORS, sourceColors } from "@/lib/analytics/colors";
import { batchBytesFor, formatBatch, formatScore, idealScore, isLowQuality } from "@/lib/analytics/quality";
import { averageQuality, groupBySource, producedInWindow, qualityTrail } from "@/lib/analytics/sourceStats";
import { isOnline, sourceStatus, type SourceStatusKey } from "@/lib/analytics/status";
import { loadDashboard, type PoolPoint, type QualityPoint, type ReceiptQualityPoint } from "@/lib/dashboard/data";
import { formatRelative, sourceKind, type SourceKind } from "@/lib/dashboard/format";
import { POOL_OPTIONS, sourceDisplayName } from "@/lib/entropy/modes";
import type { SourceDetail } from "@/lib/sources/ems";

// Server-only. Everything the Analytics page (and the Dashboard overview)
// shows, derived from the cached reads in lib/dashboard/data.ts.

/**
 * A source's state and 24 h figures, shared with the Sources page.
 * `asOf` is when `d` was fetched from EMS: its heartbeat is judged at that
 * moment, so a cached copy never turns online sources into "not reporting".
 * 24 h quality comes from our snapshots, or from this site's receipts when
 * the source has no scored snapshots.
 */
export function summarizeSource(
  d: SourceDetail,
  points: QualityPoint[],
  asOf: number,
  receiptPoints: ReceiptQualityPoint[] = [],
) {
  const scoredSnapshots = points.some((p) => p.quality > 0);
  const qualityPoints = scoredSnapshots ? points : receiptPoints;
  return {
    status: sourceStatus(d, asOf) as SourceStatusKey,
    quality: d.qualityScore > 0 ? d.qualityScore : null,
    quality24h: averageQuality(qualityPoints),
    batchBytes: batchBytesFor(d.sourceId, d.batchBytes),
    history: qualityTrail(qualityPoints),
    produced24h: producedInWindow(points),
    pausedReason: d.enabled ? null : d.autoDisabledReason,
  };
}

/** One source on the quality charts. `score` is the 24 h mean, or the latest score without history. */
export type QualitySeries = {
  id: string;
  name: string;
  color: string;
  batchBytes: number;
  score: number;
  isAverage: boolean;
  points: { t: number; q: number }[];
};

/** One slice of the source mix: how many sources are of a kind. */
export type MixSlice = { label: string; value: number; color: string };

export type AttentionItem = { id: string; name: string; issue: string };

export type Overview = {
  total: number | null;
  online: number | null;
  notReporting: number;
  offline: number;
  disabled: number;
  /** Names of online sources well below ideal for their batch size; null when EMS is down. */
  lowQuality: string[] | null;
  signingAlg: string | null;
  qvPoolBytes: number | null;
  hqPoolBytes: number | null;
  /** Every source (any status) by kind, in fixed order; empty when EMS is down. */
  mix: MixSlice[];
};

/** Source mix slices, in fixed order and color. */
const KIND_ORDER: Exclude<SourceKind, "Simulated">[] = ["QPU", "QRNG", "Hardware", "Public beacon"];

function sourceMix(sources: SourceDetail[]): MixSlice[] {
  const counts = new Map<SourceKind, number>();
  for (const s of sources) {
    const k = sourceKind(s.sourceType, s.sourceId);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return KIND_ORDER.map((k) => ({ label: k, value: counts.get(k) ?? 0, color: KIND_COLORS[k] })).filter(
    (d) => d.value > 0,
  );
}

const POOL_COLOR = Object.fromEntries(POOL_OPTIONS.map((p, i) => [p.poolId, SERIES_COLORS[i]]));

/** Points grouped into one row per snapshot time, keyed by series id. */
function toRows<P extends { t: number }>(points: P[], key: (p: P) => string, value: (p: P) => number | null): ChartRow[] {
  const byT = new Map<number, ChartRow>();
  for (const p of points) {
    let row = byT.get(p.t);
    if (!row) {
      row = { t: p.t } as ChartRow;
      byT.set(p.t, row);
    }
    row[key(p)] = value(p);
  }
  return [...byT.values()].sort((a, b) => a.t - b.t);
}

function poolChart(history: PoolPoint[]): { rows: ChartRow[]; series: ChartSeries[] } {
  const present = new Set(history.map((p) => p.poolId));
  const series = POOL_OPTIONS.filter((p) => present.has(p.poolId)).map((p) => ({
    key: p.poolId,
    name: p.name,
    color: POOL_COLOR[p.poolId],
  }));
  return { rows: toRows(history, (p) => p.poolId, (p) => p.bytes), series };
}

export async function loadAnalytics() {
  const { sources, pools, signingAlg, qualityHistory, poolHistory, receiptQuality, now, sourcesAt } =
    await loadDashboard();
  const history = groupBySource(qualityHistory ?? []);
  const receiptHistory = groupBySource(receiptQuality ?? []);
  const colors = sourceColors((sources ?? []).map((s) => s.sourceId));

  const rows = (sources ?? []).map((d) => ({
    d,
    name: sourceDisplayName(d.sourceId),
    ...summarizeSource(d, history.get(d.sourceId) ?? [], sourcesAt ?? now, receiptHistory.get(d.sourceId) ?? []),
  }));

  const quality: QualitySeries[] = [];
  const unknownBatch: string[] = [];
  const lowQuality: string[] = [];
  const attention: AttentionItem[] = [];

  for (const r of rows) {
    const id = r.d.sourceId;
    const score = r.quality24h ?? r.quality;
    if (isOnline(r.status) && score !== null) {
      if (r.batchBytes === null) {
        unknownBatch.push(r.name);
      } else {
        quality.push({
          id,
          name: r.name,
          color: colors[id],
          batchBytes: r.batchBytes,
          score,
          isAverage: r.quality24h !== null,
          points: r.history,
        });
        if (isLowQuality(score, r.batchBytes)) {
          lowQuality.push(r.name);
          attention.push({
            id,
            name: r.name,
            issue: `Averaging ${formatScore(score)}, where random data scores ${formatScore(idealScore(r.batchBytes))} at its ${formatBatch(r.batchBytes)} batch size`,
          });
        }
      }
    }
    if (r.status === "not_reporting") {
      attention.push({ id, name: r.name, issue: `Last heartbeat ${formatRelative(r.d.lastSeen, now)}` });
    } else if (r.status === "offline") {
      attention.push({ id, name: r.name, issue: "Offline" });
    } else if (r.pausedReason) {
      attention.push({ id, name: r.name, issue: `Paused itself: ${r.pausedReason}` });
    }
  }
  quality.sort((a, b) => a.name.localeCompare(b.name));

  const count = (k: SourceStatusKey) => rows.filter((r) => r.status === k).length;
  const poolBytes = (poolId: string) => pools?.find((p) => p.pool_id === poolId)?.bytes_available ?? null;

  const overview: Overview = {
    total: sources ? rows.length : null,
    online: sources ? rows.filter((r) => isOnline(r.status)).length : null,
    notReporting: count("not_reporting"),
    offline: count("offline"),
    disabled: count("disabled"),
    lowQuality: sources ? lowQuality : null,
    signingAlg,
    qvPoolBytes: poolBytes("pool_quantum_verified"),
    hqPoolBytes: poolBytes("pool_highest_quality"),
    mix: sourceMix(sources ?? []),
  };

  // Quantum sources only: host hardware RNGs produce orders of magnitude more.
  const produced: BarDatum[] = rows
    .filter((r) => {
      const k = sourceKind(r.d.sourceType, r.d.sourceId);
      return (k === "QPU" || k === "QRNG") && (r.produced24h ?? 0) > 0;
    })
    .map((r) => ({ label: r.name, value: r.produced24h!, color: colors[r.d.sourceId] }))
    .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));

  return {
    now,
    overview,
    attention,
    quality,
    unknownBatch: unknownBatch.sort(),
    hasHistory: (qualityHistory?.length ?? 0) > 0 || (receiptQuality?.length ?? 0) > 0,
    pools: poolChart(poolHistory ?? []),
    produced,
  };
}

export type AnalyticsData = Awaited<ReturnType<typeof loadAnalytics>>;
