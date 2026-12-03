import StatCard from "@/components/StatCard";
import CategoryBarChart, { type BarDatum } from "@/components/dashboard/CategoryBarChart";
import DonutChart, { type DonutSlice } from "@/components/dashboard/DonutChart";
import TimeSeriesChart, { type ChartRow, type ChartSeries } from "@/components/dashboard/TimeSeriesChart";
import { loadDashboard, type DrawStats, type PoolPoint, type QualityPoint } from "@/lib/dashboard/data";
import { formatBytes, formatRelative, sourceKind, type SourceKind } from "@/lib/dashboard/format";
import { POOL_OPTIONS, sourceDisplayName } from "@/lib/entropy/modes";
import { poolKeyLabel } from "@/lib/receipts/pools";
import type { PoolInventory } from "@/lib/sources/egress";
import type { SourceDetail } from "@/lib/sources/ems";

// Categorical series colors, fixed order (validated: light surface, all checks
// pass; contrast relief comes from legends, tooltips and the table below).
const SERIES_COLORS = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"];
const OVERFLOW_COLOR = "#919191";

/** Each tier pool keeps one color across the 24 h line and the "now" bars. */
const POOL_COLOR = Object.fromEntries(POOL_OPTIONS.map((p, i) => [p.poolId, SERIES_COLORS[i]]));
/** Source mix slices, in fixed order and color. */
const KIND_ORDER: Exclude<SourceKind, "Simulated">[] = ["QPU", "QRNG", "Hardware", "Public beacon"];

const isActive = (s: SourceDetail) => s.status === "online" && s.enabled;
const hasQuality = (q: number) => q > 0;
const byValueDesc = (a: BarDatum, b: BarDatum) => b.value - a.value || a.label.localeCompare(b.label);

const dayFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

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

function producedBars(sources: SourceDetail[]): BarDatum[] {
  return sources
    .filter((s) => s.bytesProduced > 0)
    .map((s) => ({ label: sourceDisplayName(s.sourceId), value: s.bytesProduced }))
    .sort(byValueDesc);
}

function quantumJobBars(sources: SourceDetail[]): BarDatum[] {
  return sources
    .filter((s) => sourceKind(s.sourceType, s.sourceId) === "QPU")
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

function poolNowBars(pools: PoolInventory[]): BarDatum[] {
  return POOL_OPTIONS.flatMap((p) => {
    const inv = pools.find((x) => x.pool_id === p.poolId);
    return inv ? [{ label: p.name, value: inv.bytes_available, color: POOL_COLOR[p.poolId] }] : [];
  });
}

// --- Draw charts (this site's own draws table) -----------------------------

function servedDaily(stats: DrawStats): BarDatum[] {
  return stats.daily.map((d) => ({ label: dayFmt.format(new Date(`${d.day}T00:00:00Z`)), value: d.bytes }));
}

function servedBySource(stats: DrawStats): BarDatum[] {
  return stats.byKey
    .filter((k) => k.bytes > 0)
    .map((k) => ({ label: poolKeyLabel(k.key), value: k.bytes }))
    .sort(byValueDesc);
}

// --- Layout -----------------------------------------------------------------

function ChartCard({ title, range, children }: { title: string; range?: string; children: React.ReactNode }) {
  return (
    <section className="default-radius min-w-0 border border-gray-100 p-4">
      <h2 className="mb-4 flex flex-wrap items-baseline gap-x-3 text-lg font-semibold text-gray-600">
        {title}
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

const CARD_GRID = "mb-12 grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 lg:grid-cols-4";

/** Dashboard analytics: live EMS cards, charts and table; 24 h snapshot and 30 day draw charts. */
export default async function DashboardAnalytics() {
  const { sources, pools, signingAlg, qualityHistory, poolHistory, drawStats, now } = await loadDashboard();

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
        <StatCard label="Registered sources" value={sources ? String(sources.length) : "-"} />
        <StatCard label="Active sources" value={active ? String(active.length) : "-"} />
        <StatCard label="Average quality" value={avgQuality} />
        <StatCard label="Signing algorithm" value={signingAlg ?? "-"} />
        <StatCard label="Quantum verified pool" value={poolBytes(pools, "pool_quantum_verified")} />
        <StatCard label="Highest quality pool" value={poolBytes(pools, "pool_highest_quality")} />
        <StatCard label="Total entropy served" value={drawStats ? formatBytes(drawStats.totalBytes) : "-"} />
        <StatCard label="Draws (30 days)" value={drawStats ? drawStats.draws.toLocaleString("en-US") : "-"} />
      </div>

      <div className="mb-12 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartCard title="Entropy source quality" range="Last 24 hours">
          <Lines rows={quality.rows} series={quality.series} unit="quality" />
        </ChartCard>
        <ChartCard title="Quality by source">
          <Bars data={qualityBars(live)} unit="quality" domainMax={100} />
        </ChartCard>

        <ChartCard title="Pool inventory" range="Last 24 hours">
          <Lines rows={poolSeries.rows} series={poolSeries.series} unit="bytes" />
        </ChartCard>
        <ChartCard title="Pool inventory now">
          <Bars data={poolNowBars(pools ?? [])} unit="bytes" />
        </ChartCard>

        <ChartCard title="Entropy produced by source">
          <Bars data={producedBars(live)} unit="bytes" />
        </ChartCard>
        <ChartCard title="Quantum jobs">
          <Bars data={quantumJobBars(live)} unit="count" />
        </ChartCard>

        <ChartCard title="Entropy served" range="Last 30 days">
          {drawStats?.daily.some((d) => d.bytes > 0) ? (
            <CategoryBarChart data={servedDaily(drawStats)} unit="bytes" orientation="vertical" />
          ) : (
            <NoData />
          )}
        </ChartCard>
        <ChartCard title="Draws by source" range="Last 30 days">
          <Bars data={drawStats ? servedBySource(drawStats) : []} unit="bytes" />
        </ChartCard>

        <ChartCard title="Source mix">{mix.length ? <DonutChart data={mix} /> : <NoData />}</ChartCard>
      </div>

      {sources && sources.length > 0 && (
        <section className="mb-12">
          <h2 className="mb-4 text-xl font-semibold text-gray-600">Entropy source monitoring</h2>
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
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="default-radius h-24 animate-pulse bg-gray-50" />
      ))}
    </div>
  );
}
