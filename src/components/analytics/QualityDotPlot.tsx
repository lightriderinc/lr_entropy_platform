"use client";

import { formatScore } from "@/lib/analytics/quality";
import { useState } from "react";

export type DotDatum = {
  id: string;
  label: string;
  color: string;
  value: number;
  /** Extra lines for the hover card. */
  detail: string[];
};

const TICK_STEP = 5;

/**
 * One dot per source on a shared 0-100 score scale, zoomed to where the
 * scores are, with a dashed guide for perfectly random data. Dots, not bars:
 * the axis doesn't start at zero, and bars would exaggerate the gaps.
 */
export default function QualityDotPlot({
  data,
  ideal,
  idealLabel,
}: {
  data: DotDatum[];
  ideal: number;
  idealLabel: string;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const rows = [...data].sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
  const lowest = Math.min(ideal, ...rows.map((d) => d.value));
  const min = Math.max(0, Math.floor((lowest - 2) / TICK_STEP) * TICK_STEP);
  const max = 100;
  const pct = (v: number) => `${((Math.min(max, Math.max(min, v)) - min) / (max - min)) * 100}%`;
  const ticks = Array.from({ length: (max - min) / TICK_STEP + 1 }, (_, i) => min + i * TICK_STEP);

  return (
    <div className="text-xs text-gray-600">
      <div className="grid grid-cols-[minmax(0,11rem)_1fr_3rem] items-center gap-x-3">
        {/* Guide label row */}
        <span />
        <div className="relative h-5">
          <span
            className="absolute -translate-x-1/2 whitespace-nowrap text-[11px] text-gray-500"
            style={{ left: pct(ideal) }}
          >
            {idealLabel}
          </span>
        </div>
        <span />

        {rows.map((d) => {
          const active = hover === d.id;
          return (
            <div
              key={d.id}
              className={`contents`}
              onMouseEnter={() => setHover(d.id)}
              onMouseLeave={() => setHover(null)}
            >
              <span className={`truncate py-2 text-sm ${active ? "text-gray-900" : "text-gray-700"}`} title={d.label}>
                {d.label}
              </span>
              <div
                tabIndex={0}
                aria-label={`${d.label}: ${formatScore(d.value)}. ${d.detail.join(". ")}`}
                onFocus={() => setHover(d.id)}
                onBlur={() => setHover(null)}
                className={`relative h-9 outline-none ${active ? "bg-gray-50" : ""}`}
              >
                {ticks.map((t) => (
                  <span key={t} className="absolute inset-y-0 border-l border-gray-100" style={{ left: pct(t) }} />
                ))}
                <span
                  className="absolute inset-y-0 border-l border-dashed border-gray-400"
                  style={{ left: pct(ideal) }}
                />
                <span
                  className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white"
                  style={{ left: pct(d.value), background: d.color }}
                />
                {active && (
                  <div
                    role="tooltip"
                    className="pointer-events-none absolute bottom-full z-10 mb-1 -translate-x-1/2 whitespace-nowrap default-radius border border-gray-100 bg-white px-3 py-2 shadow-sm"
                    style={{ left: pct(d.value) }}
                  >
                    <div className="flex items-center gap-2 font-medium text-gray-800">
                      <span className="h-2 w-2 rounded-full" style={{ background: d.color }} />
                      {d.label}
                    </div>
                    {d.detail.map((line) => (
                      <div key={line} className="text-gray-600">
                        {line}
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <span className="text-right text-sm font-medium tabular-nums text-gray-800">{formatScore(d.value)}</span>
            </div>
          );
        })}

        {/* Axis */}
        <span />
        <div className="relative mt-1 h-4 border-t border-gray-200">
          {ticks.map((t) => (
            <span key={t} className="absolute top-1 -translate-x-1/2 tabular-nums text-gray-500" style={{ left: pct(t) }}>
              {t}
            </span>
          ))}
        </div>
        <span />
      </div>
    </div>
  );
}
