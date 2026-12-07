"use client";

import type { MixSlice } from "@/lib/analytics/data";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip, type TooltipContentProps } from "recharts";

function SliceTooltip({ active, payload }: TooltipContentProps<number, string>) {
  const p = payload?.[0];
  if (!active || !p) return null;
  const d = p.payload as MixSlice;
  return (
    <div className="default-radius border border-gray-100 bg-white px-3 py-2 text-xs shadow-sm">
      <div className="flex items-center gap-2 text-gray-700">
        <span className="h-2 w-2 rounded-full" style={{ background: d.color }} />
        <span>{d.label}</span>
        <span className="ml-auto pl-4 font-medium text-gray-800">{d.value.toLocaleString("en-US")}</span>
      </div>
    </div>
  );
}

/** Donut of sources by kind, with the total in the middle and a legend with counts. */
export default function SourceMixDonut({ data }: { data: MixSlice[] }) {
  const total = data.reduce((n, d) => n + d.value, 0);
  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:justify-center">
      <div className="relative h-40 w-40 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="label"
              innerRadius="62%"
              outerRadius="92%"
              paddingAngle={data.length > 1 ? 2 : 0}
              stroke="#ffffff"
              strokeWidth={2}
              isAnimationActive={false}
            >
              {data.map((d) => (
                <Cell key={d.label} fill={d.color} />
              ))}
            </Pie>
            {/* Above the total overlaid in the hole, which comes later in the DOM. */}
            <Tooltip wrapperStyle={{ zIndex: 10 }} content={(props) => <SliceTooltip {...(props as TooltipContentProps<number, string>)} />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-semibold text-gray-800">{total.toLocaleString("en-US")}</span>
          <span className="text-xs text-gray-500">sources</span>
        </div>
      </div>
      <ul className="space-y-2 text-sm">
        {data.map((d) => (
          <li key={d.label} className="flex items-center gap-2 text-gray-700">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.color }} />
            <span>{d.label}</span>
            <span className="ml-auto pl-6 font-medium tabular-nums text-gray-800">{d.value.toLocaleString("en-US")}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
