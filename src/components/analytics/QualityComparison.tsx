"use client";

import BatchSizeToggle from "@/components/analytics/BatchSizeToggle";
import ChartCard, { NoData } from "@/components/analytics/ChartCard";
import QualityDotPlot, { type DotDatum } from "@/components/analytics/QualityDotPlot";
import TimeSeriesChart, { type ChartRow } from "@/components/dashboard/TimeSeriesChart";
import type { QualitySeries } from "@/lib/analytics/data";
import {
  DEFAULT_COMPARE_BATCH,
  formatBatch,
  formatScore,
  idealScore,
  scoreAtBatchSize,
  type CompareBatchSize,
} from "@/lib/analytics/quality";
import { useState } from "react";

/** A score at the chosen batch size; sources without a known batch size keep their own score. */
function atTarget(score: number, batchBytes: number | null, target: number): number {
  return batchBytes === null ? score : scoreAtBatchSize(score, batchBytes, target);
}

function dots(series: QualitySeries[], target: number): DotDatum[] {
  return series.map((s) => {
    const avg = s.isAverage ? " (24 h avg)" : "";
    return {
      id: s.id,
      label: s.name,
      color: s.color,
      value: atTarget(s.score, s.batchBytes, target),
      detail:
        s.batchBytes === null
          ? [`Measured ${formatScore(s.score)}${avg}`]
          : [
              `${formatScore(scoreAtBatchSize(s.score, s.batchBytes, target))} at ${formatBatch(target)}`,
              `Measured ${formatScore(s.score)} on its ${formatBatch(s.batchBytes)} batches${avg}`,
            ],
    };
  });
}

function trendRows(series: QualitySeries[], target: number): ChartRow[] {
  const byT = new Map<number, ChartRow>();
  for (const s of series) {
    for (const p of s.points) {
      let row = byT.get(p.t);
      if (!row) {
        row = { t: p.t } as ChartRow;
        byT.set(p.t, row);
      }
      row[s.id] = atTarget(p.q, s.batchBytes, target);
    }
  }
  return [...byT.values()].sort((a, b) => a.t - b.t);
}

/** Quality section: a batch-size picker driving the comparison and the 24 h trend. */
export default function QualityComparison({
  series,
  compareInfo,
  trendInfo,
}: {
  series: QualitySeries[];
  compareInfo: React.ReactNode;
  trendInfo: React.ReactNode;
}) {
  const [target, setTarget] = useState<CompareBatchSize>(DEFAULT_COMPARE_BATCH);
  const ideal = idealScore(target);
  const idealLabel = `Random data ${formatScore(ideal)}`;
  const withHistory = series.filter((s) => s.points.length > 0);
  const rows = trendRows(withHistory, target);

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold text-gray-600">Quality</h2>
        <BatchSizeToggle value={target} onChange={setTarget} />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartCard
          title="Source quality"
          range={`At ${formatBatch(target)} batches`}
          info={compareInfo}
        >
          {series.length ? <QualityDotPlot data={dots(series, target)} ideal={ideal} idealLabel={idealLabel} /> : <NoData />}
        </ChartCard>
        <ChartCard title="Quality over time" range="Last 24 hours" info={trendInfo}>
          {rows.length ? (
            <TimeSeriesChart
              rows={rows}
              series={withHistory.map((s) => ({ key: s.id, name: s.name, color: s.color }))}
              unit="quality"
              reference={{ value: ideal, label: idealLabel }}
            />
          ) : (
            <NoData />
          )}
        </ChartCard>
      </div>
    </section>
  );
}
