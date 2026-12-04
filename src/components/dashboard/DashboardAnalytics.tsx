import StatCard from "@/components/StatCard";
import CategoryBarChart, { type BarDatum } from "@/components/dashboard/CategoryBarChart";
import DonutChart, { type DonutSlice } from "@/components/dashboard/DonutChart";
import InfoPopover from "@/components/dashboard/InfoPopover";
import TimeSeriesChart, { type ChartRow, type ChartSeries } from "@/components/dashboard/TimeSeriesChart";
import * as INFO from "@/components/dashboard/analyticsInfo";
import { loadDashboard, type PoolPoint, type QualityPoint } from "@/lib/dashboard/data";
import { formatBytes, formatRelative, sourceKind, type SourceKind } from "@/lib/dashboard/format";
import { POOL_OPTIONS, sourceDisplayName } from "@/lib/entropy/modes";
import type { PoolInventory } from "@/lib/sources/egress";
import type { SourceDetail } from "@/lib/sources/ems";

// Categorical series colors, fixed order (validated: light surface, all checks
// pass; contrast relief comes from legends, tooltips and the table below).
const SERIES_COLORS = [
  "#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17",
  "#6a4ce2", "#ec4647", "#0aa5c2", "#8c564b", "#b5179e", "#5c6b00",
];
const OVERFLOW_COLOR = "#919191";

/** Each tier pool keeps one color across the 24 h line and the "now" bars. */
const POOL_COLOR = Object.fromEntries(POOL_OPTIONS.map((p, i) => [p.poolId, SERIES_COLORS[i]]));
/** Source mix slices, in fixed order and color. */
const KIND_ORDER: Exclude<SourceKind, "Simulated">[] = ["QPU", "QRNG", "Hardware", "Public beacon"];

const isActive = (s: SourceDetail) => s.status === "online" && s.enabled;
const hasQuality = (q: number) => q > 0;
const byValueDesc = (a: BarDatum, b: BarDatum) => b.value - a.value || a.label.localeCompare(b.label);

function poolBytes(pools: PoolInventory[] | null, poolId: string): string {
  const p = pools?.find((x) => x.pool_id === poolId);
  return p ? formatBytes(p.bytes_available) : "-";
}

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

function qualityChart(history: QualityPoint[], live: SourceDetail[] | null) {
  // Active = live EMS state; if EMS is down, the latest snapshot's state.
  let activeIds: Set<string>;
  if (live) {
    activeIds = new Set(live.filter(isActive).map((s) => s.sourceId));
  } else {
    const lastT = history.at(-1)?.t;
    activeIds = new Set(history.filter((p) => p.t === lastT && p.active).map((p) => p.sourceId));
  }
  const withQuality = new Set(history.filter((p) => hasQuality(p.quality)).map((p) => p.sourceId));
  // Color follows the source (alphabetical over all sources in the window),
  // not its position among the lines shown, so filtering never repaints one.
  const allIds = [...new Set(history.map((p) => p.sourceId))].sort();
  const series: ChartSeries[] = allIds
    .filter((id) => activeIds.has(id) && withQuality.has(id))
    .map((id) => ({
      key: id,
      name: sourceDisplayName(id),
      color: SERIES_COLORS[allIds.indexOf(id)] ?? OVERFLOW_COLOR,
    }));
  const shown = new Set(series.map((s) => s.key));
  const rows = toRows(
    history.filter((p) => shown.has(p.sourceId)),
    (p) => p.sourceId,
    (p) => (hasQuality(p.quality) ? p.quality : null),
  );
  return { rows, series };
}

function poolChart(history: PoolPoint[]) {
  const present = new Set(history.map((p) => p.poolId));
  const series: ChartSeries[] = POOL_OPTIONS.filter((p) => present.has(p.poolId)).map((p) => ({
    key: p.poolId,
    name: p.name,
    color: POOL_COLOR[p.poolId],
  }));
  return { rows: toRows(history, (p) => p.poolId, (p) => p.bytes), series };
}

// --- Live EMS charts --------------------------------------------------------

function qualityBars(sources: SourceDetail[]): BarDatum[] {
  return sources
    .filter((s) => isActive(s) && hasQuality(s.qualityScore))
    .map((s) => ({ label: sourceDisplayName(s.sourceId), value: s.qualityScore }))
    .sort(byValueDesc);
}

/** Quantum sources only (QPU and QRNG); host hardware RNGs would dwarf them. */
function producedBars(sources: SourceDetail[]): BarDatum[] {
  return sources
    .filter((s) => {
      const k = sourceKind(s.sourceType, s.sourceId);
      return (k === "QPU" || k === "QRNG") && s.bytesProduced > 0;
    })
    .map((s) => ({ label: sourceDisplayName(s.sourceId), value: s.bytesProduced }))
    .sort(byValueDesc);
}

function quantumJobBars(sources: SourceDetail[]): BarDatum[] {
  return sources
    .filter((s) => sourceKind(s.sourceType, s.sourceId) === "QPU" && s.cloudJobs > 0)
    .map((s) => ({ label: sourceDisplayName(s.sourceId), value: s.cloudJobs }))
    .sort(byValueDesc);
}

function sourceMix(sources: SourceDetail[]): DonutSlice[] {
  const counts = new Map<SourceKind, number>();
  for (const s of sources) {
    const k = sourceKind(s.sourceType, s.sourceId);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return KIND_ORDER.map((k, i) => ({ label: k, value: counts.get(k) ?? 0, color: SERIES_COLORS[i] })).filter(
    (d) => d.value > 0,
  );
}

// --- Layout -----------------------------------------------------------------

function ChartCard({
  title,
  range,
  info,
  children,
}: {
  title: string;
  range?: string;
  info: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="default-radius min-w-0 border border-gray-100 p-4">
      <h2 className="mb-4 flex flex-wrap items-center gap-x-3 text-lg font-semibold text-gray-600">
        <span className="flex items-center gap-1">
          {title}
          <InfoPopover title={title}>{info}</InfoPopover>
        </span>
        {range && <span className="text-sm font-normal text-gray-400">{range}</span>}
      </h2>
      {children}
    </section>
  );
}

function NoData() {
  return <p className="py-6 text-center text-sm text-gray-400">No data yet</p>;
}

function Bars({ data, unit, orientation, domainMax }: Parameters<typeof CategoryBarChart>[0]) {
  return data.length ? (
    <CategoryBarChart data={data} unit={unit} orientation={orientation} domainMax={domainMax} />
  ) : (
    <NoData />
  );
}

function Lines({ rows, series, unit }: { rows: ChartRow[]; series: ChartSeries[]; unit: "quality" | "bytes" }) {
  return rows.length && series.length ? <TimeSeriesChart rows={rows} series={series} unit={unit} /> : <NoData />;
}

function StatusCell({ source }: { source: SourceDetail }) {
  const [label, dot, text] = !source.enabled
    ? ["Disabled", "bg-amber-500", "text-amber-700"]
    : source.status === "online"
      ? ["Online", "bg-emerald-500", "text-emerald-700"]
      : ["Offline", "bg-gray-400", "text-gray-400"];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium ${text}`}>
      <span className={`h-2 w-2 rounded-full ${dot}`} />
      {label}
    </span>
  );
}

const TH = "whitespace-nowrap px-4 py-2 font-medium text-gray-700";
const TD = "whitespace-nowrap px-4 py-3 text-gray-700";

function SourceTable({ sources, now }: { sources: SourceDetail[]; now: number }) {
  const rows = [...sources].sort(
    (a, b) =>
      Number(isActive(b)) - Number(isActive(a)) ||
      sourceDisplayName(a.sourceId).localeCompare(sourceDisplayName(b.sourceId)),
  );
  return (
    <div className="overflow-x-auto default-radius border border-gray-100">
      <table className="w-full text-left text-sm">
        <thead className="bg-gray-100">
          <tr>
            <th className={TH}>Source</th>
            <th className={TH}>Type</th>
            <th className={`${TH} text-right`}>Quality</th>
            <th className={TH}>Status</th>
            <th className={`${TH} text-right`}>Produced</th>
            <th className={`${TH} text-right`}>Quantum jobs</th>
            <th className={TH}>Last seen</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => {
            const kind = sourceKind(s.sourceType, s.sourceId);
            return (
              <tr key={s.sourceId} className="border-b border-gray-100 last:border-b-0 transition-colors hover:bg-gray-50">
                <td className={`${TD} font-medium text-gray-800`}>{sourceDisplayName(s.sourceId)}</td>
                <td className={TD}>{kind}</td>
                <td className={`${TD} text-right tabular-nums`}>
                  {hasQuality(s.qualityScore) ? `${Math.round(s.qualityScore)}/100` : "N/A"}
                </td>
                <td className={TD}>
                  <StatusCell source={s} />
                </td>
                <td className={`${TD} text-right tabular-nums`}>{formatBytes(s.bytesProduced)}</td>
                <td className={`${TD} text-right tabular-nums`}>{kind === "QPU" ? s.cloudJobs.toLocaleString("en-US") : ""}</td>
                <td className={TD}>{formatRelative(s.lastSeen, now)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const CARD_GRID = "mb-12 grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 lg:grid-cols-3";

/** Dashboard analytics: live EMS cards, charts and table, plus 24 h snapshot charts. */
export default async function DashboardAnalytics() {
  const { sources, pools, signingAlg, qualityHistory, poolHistory, now } = await loadDashboard();

  const active = sources?.filter(isActive) ?? null;
  const scored = active?.filter((s) => hasQuality(s.qualityScore)) ?? [];
  const avgQuality = scored.length
    ? `${Math.round(scored.reduce((sum, s) => sum + s.qualityScore, 0) / scored.length)}/100`
    : "-";

  const quality = qualityChart(qualityHistory ?? [], sources);
  const poolSeries = poolChart(poolHistory ?? []);
  const live = sources ?? [];
  const mix = sourceMix(live);

  return (
    <>
      <div className={CARD_GRID}>
        <StatCard label="Registered sources" value={sources ? String(sources.length) : "-"} info={INFO.INFO_REGISTERED} />
        <StatCard label="Active sources" value={active ? String(active.length) : "-"} info={INFO.INFO_ACTIVE} />
        <StatCard label="Average quality" value={avgQuality} info={INFO.INFO_AVG_QUALITY} />
        <StatCard label="Signing algorithm" value={signingAlg ?? "-"} info={INFO.INFO_SIGNING} />
        <StatCard
          label="Quantum verified pool"
          value={poolBytes(pools, "pool_quantum_verified")}
          info={INFO.INFO_QV_POOL}
        />
        <StatCard
          label="Highest quality pool"
          value={poolBytes(pools, "pool_highest_quality")}
          info={INFO.INFO_HQ_POOL}
        />
      </div>

      <div className="mb-12 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartCard title="Entropy source quality" range="Last 24 hours" info={INFO.INFO_QUALITY_HISTORY}>
          <Lines rows={quality.rows} series={quality.series} unit="quality" />
        </ChartCard>
        <ChartCard title="Quality by source" info={INFO.INFO_QUALITY_BARS}>
          <Bars data={qualityBars(live)} unit="quality" domainMax={100} />
        </ChartCard>

        <ChartCard title="Pool inventory" range="Last 24 hours" info={INFO.INFO_POOL_HISTORY}>
          <Lines rows={poolSeries.rows} series={poolSeries.series} unit="bytes" />
        </ChartCard>
        <ChartCard title="Source mix" info={INFO.INFO_SOURCE_MIX}>{mix.length ? <DonutChart data={mix} /> : <NoData />}</ChartCard>

        <ChartCard title="Quantum entropy produced" info={INFO.INFO_PRODUCED}>
          <Bars data={producedBars(live)} unit="bytes" />
        </ChartCard>
        <ChartCard title="Quantum jobs" info={INFO.INFO_JOBS}>
          <Bars data={quantumJobBars(live)} unit="count" />
        </ChartCard>
      </div>

      {sources && sources.length > 0 && (
        <section className="mb-12">
          <h2 className="mb-4 flex items-center gap-1 text-xl font-semibold text-gray-600">
            Entropy source monitoring
            <InfoPopover title="Entropy source monitoring">{INFO.INFO_MONITORING}</InfoPopover>
          </h2>
          <SourceTable sources={sources} now={now} />
        </section>
      )}
    </>
  );
}

/** Same footprint as the cards, while EMS and the database are read. */
export function DashboardAnalyticsSkeleton() {
  return (
    <div className={CARD_GRID}>
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="default-radius h-24 animate-pulse bg-gray-50" />
      ))}
    </div>
  );
}
