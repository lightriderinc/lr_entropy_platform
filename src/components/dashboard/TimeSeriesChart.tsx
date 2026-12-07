"use client";

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";
import { formatBytes, formatValue } from "@/lib/dashboard/format";

export type ChartSeries = { key: string; name: string; color: string };
/** One time bucket: `t` (ms) plus a value per series key (null = gap). */
export type ChartRow = { t: number } & Record<string, number | null>;
type Unit = "quality" | "bytes";

// Chart chrome: recessive grid and axes, text in the site's gray inks.
const GRID = "#e7e7e7";
const AXIS = "#c2c2c2";
const TICK = "#666666";

const timeFmt = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" });
const dateTimeFmt = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

function ChartTooltip({ active, payload, label, unit }: TooltipContentProps<number, string> & { unit: Unit }) {
  if (!active || !payload?.length) return null;
  const items = payload.filter((p) => typeof p.value === "number");
  if (!items.length) return null;
  return (
    <div className="default-radius border border-gray-100 bg-white px-3 py-2 text-xs shadow-sm">
      <div className="mb-1 font-medium text-gray-500">{dateTimeFmt.format(Number(label))}</div>
      {items.map((p) => (
        <div key={String(p.dataKey)} className="flex items-center gap-2 text-gray-700">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
          <span>{p.name}</span>
          <span className="ml-auto pl-4 font-medium text-gray-800">{formatValue(Number(p.value), unit)}</span>
        </div>
      ))}
    </div>
  );
}

/** A dashed horizontal guide, e.g. the score perfectly random data would get. */
export type ChartReference = { value: number; label: string };

export default function TimeSeriesChart({
  rows,
  series,
  unit,
  reference,
  height = "h-72",
}: {
  rows: ChartRow[];
  series: ChartSeries[];
  unit: Unit;
  reference?: ChartReference;
  /** Tailwind height class. */
  height?: string;
}) {
  return (
    <div className={`${height} w-full`}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis
            dataKey="t"
            type="number"
            scale="time"
            domain={["dataMin", "dataMax"]}
            tickFormatter={(t: number) => timeFmt.format(t)}
            stroke={AXIS}
            tick={{ fill: TICK, fontSize: 12 }}
            tickLine={false}
            minTickGap={40}
          />
          <YAxis
            domain={
              unit === "quality"
                ? [(min: number) => Math.max(0, Math.floor((Math.min(min, reference?.value ?? 100) - 5) / 10) * 10), 100]
                : [0, "auto"]
            }
            tickFormatter={(v: number) => (unit === "bytes" ? formatBytes(v) : String(v))}
            stroke={AXIS}
            tick={{ fill: TICK, fontSize: 12 }}
            tickLine={false}
            axisLine={false}
            width={unit === "bytes" ? 72 : 36}
          />
          <Tooltip
            content={(props) => <ChartTooltip {...(props as TooltipContentProps<number, string>)} unit={unit} />}
            cursor={{ stroke: AXIS, strokeWidth: 1 }}
          />
          {series.length > 1 && (
            <Legend
              iconType="circle"
              iconSize={8}
              formatter={(value: string) => <span className="text-xs text-gray-600">{value}</span>}
            />
          )}
          {reference && (
            <ReferenceLine
              y={reference.value}
              stroke="#8a8a8a"
              strokeDasharray="4 4"
              label={{ value: reference.label, position: "insideTopRight", fill: TICK, fontSize: 11 }}
            />
          )}
          {series.map((s) => (
            <Line
              key={s.key}
              dataKey={s.key}
              name={s.name}
              stroke={s.color}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, strokeWidth: 2, stroke: "#ffffff" }}
              connectNulls={false}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
