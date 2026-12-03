"use client";

import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from "recharts";
import { formatBytes, formatValue, type ValueUnit } from "@/lib/dashboard/format";

export type BarDatum = { label: string; value: number; color?: string };

// Same chart chrome as TimeSeriesChart.
const GRID = "#e7e7e7";
const AXIS = "#c2c2c2";
const TICK = "#666666";
const DEFAULT_COLOR = "#257de0";
const BAR_PX = 34;

function axisValue(v: number, unit: ValueUnit): string {
  if (unit === "bytes") return formatBytes(v);
  return Math.round(v).toLocaleString("en-US");
}

function BarTooltip({ active, payload, unit }: TooltipContentProps<number, string> & { unit: ValueUnit }) {
  const p = payload?.[0];
  if (!active || !p || typeof p.value !== "number") return null;
  const d = p.payload as BarDatum;
  return (
    <div className="default-radius border border-gray-100 bg-white px-3 py-2 text-xs shadow-sm">
      <div className="flex items-center gap-2 text-gray-700">
        <span className="h-2 w-2 rounded-full" style={{ background: d.color ?? DEFAULT_COLOR }} />
        <span>{d.label}</span>
        <span className="ml-auto pl-4 font-medium text-gray-800">{formatValue(p.value, unit)}</span>
      </div>
    </div>
  );
}

/**
 * One bar per category. `horizontal` lays bars left-to-right with labels on
 * the left (rankings); `vertical` stands them on a category x axis (days).
 */
export default function CategoryBarChart({
  data,
  unit,
  orientation = "horizontal",
  domainMax,
}: {
  data: BarDatum[];
  unit: ValueUnit;
  orientation?: "horizontal" | "vertical";
  domainMax?: number;
}) {
  const horizontal = orientation === "horizontal";
  const height = horizontal ? Math.max(120, data.length * BAR_PX + 32) : 288;
  const valueAxis = {
    type: "number" as const,
    domain: [0, domainMax ?? "auto"] as [number, number | "auto"],
    tickFormatter: (v: number) => axisValue(v, unit),
    stroke: AXIS,
    tick: { fill: TICK, fontSize: 12 },
    tickLine: false,
    allowDecimals: unit !== "count",
  };
  const categoryAxis = {
    type: "category" as const,
    dataKey: "label",
    stroke: AXIS,
    tick: { fill: TICK, fontSize: 12 },
    tickLine: false,
  };

  return (
    <div className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout={horizontal ? "vertical" : "horizontal"}
          margin={{ top: 4, right: 16, bottom: 0, left: 0 }}
          barCategoryGap={horizontal ? 6 : 2}
        >
          <CartesianGrid stroke={GRID} horizontal={!horizontal} vertical={horizontal} />
          {horizontal ? (
            <>
              <XAxis {...valueAxis} />
              <YAxis {...categoryAxis} width={170} axisLine={false} interval={0} />
            </>
          ) : (
            <>
              <XAxis {...categoryAxis} minTickGap={16} />
              <YAxis {...valueAxis} axisLine={false} width={unit === "bytes" ? 72 : 40} />
            </>
          )}
          <Tooltip
            content={(props) => <BarTooltip {...(props as TooltipContentProps<number, string>)} unit={unit} />}
            cursor={{ fill: "#f3f3f3" }}
          />
          <Bar
            dataKey="value"
            radius={horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]}
            maxBarSize={horizontal ? 22 : 28}
            isAnimationActive={false}
          >
            {data.map((d) => (
              <Cell key={d.label} fill={d.color ?? DEFAULT_COLOR} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
