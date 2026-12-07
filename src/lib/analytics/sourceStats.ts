import type { QualityPoint } from "@/lib/dashboard/data";

// Per-source figures from the 24 h snapshot history (pure).

/** Snapshot points grouped by source id, oldest first. */
export function groupBySource(points: QualityPoint[]): Map<string, QualityPoint[]> {
  const out = new Map<string, QualityPoint[]>();
  for (const p of points) {
    const list = out.get(p.sourceId);
    if (list) list.push(p);
    else out.set(p.sourceId, [p]);
  }
  return out;
}

/** Mean of the scored snapshots; null when none were scored. */
export function averageQuality(points: QualityPoint[]): number | null {
  const scored = points.filter((p) => p.quality > 0);
  return scored.length ? scored.reduce((sum, p) => sum + p.quality, 0) / scored.length : null;
}

/**
 * Bytes produced across the window: the sum of increases between snapshots,
 * so a counter reset never shows as negative output. Null with fewer than
 * two snapshots.
 */
export function producedInWindow(points: QualityPoint[]): number | null {
  if (points.length < 2) return null;
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const d = points[i].bytes - points[i - 1].bytes;
    if (d > 0) total += d;
  }
  return total;
}

/** Scored points only, as { t, q }, for charts. */
export const qualityTrail = (points: QualityPoint[]) =>
  points.filter((p) => p.quality > 0).map((p) => ({ t: p.t, q: p.quality }));
