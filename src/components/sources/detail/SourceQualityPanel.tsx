"use client";

import TimeSeriesChart from "@/components/dashboard/TimeSeriesChart";
import { formatBatch, formatScore, idealScore, qualityVerdict } from "@/lib/analytics/quality";
import type { CatalogSource } from "@/lib/sources/filters";

const LINE_COLOR = "#257de0";

/** Headline score, what it means at this batch size, and the last 24 h. */
export default function SourceQualityPanel({ source: s }: { source: CatalogSource }) {
  const score = s.quality24h ?? s.quality;
  if (score === null) {
    return <p className="text-sm text-gray-500">No quality score yet.</p>;
  }
  const verdict = s.batchBytes !== null ? qualityVerdict(score, s.batchBytes) : null;

  return (
    <div>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-3xl font-semibold tabular-nums text-gray-800">{formatScore(score)}</span>
        <span className="text-sm text-gray-500">{s.quality24h !== null ? "24 h average" : "Latest batch"}</span>
      </div>
      <p className={`mt-1 text-sm ${verdict?.tone === "watch" ? "text-amber-700" : "text-gray-600"}`}>
        {verdict
          ? verdict.text
          : "Batch size isn't reported for this source, so its score can't be compared with others."}
      </p>

      {s.history.length > 1 && (
        <div className="mt-4">
          <TimeSeriesChart
            height="h-44"
            unit="quality"
            rows={s.history.map((p) => ({ t: p.t, [s.id]: p.q }))}
            series={[{ key: s.id, name: "Quality", color: LINE_COLOR }]}
            reference={
              s.batchBytes !== null
                ? {
                    value: idealScore(s.batchBytes),
                    label: `Random data at ${formatBatch(s.batchBytes)}`,
                  }
                : undefined
            }
          />
        </div>
      )}
    </div>
  );
}
