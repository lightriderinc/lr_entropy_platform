import ChartCard, { NoData } from "@/components/analytics/ChartCard";
import * as INFO from "@/components/analytics/info";
import CategoryBarChart, { type BarDatum } from "@/components/dashboard/CategoryBarChart";
import TimeSeriesChart, { type ChartRow, type ChartSeries } from "@/components/dashboard/TimeSeriesChart";

/** Supply section: pool levels and quantum output over the last day. */
export default function SupplyPanels({
  pools,
  produced,
}: {
  pools: { rows: ChartRow[]; series: ChartSeries[] };
  produced: BarDatum[];
}) {
  return (
    <section>
      <h2 className="mb-4 text-xl font-semibold text-gray-600">Supply</h2>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <ChartCard title="Pool levels" range="Last 24 hours" info={INFO.INFO_POOL_HISTORY}>
          {pools.rows.length && pools.series.length ? (
            <TimeSeriesChart rows={pools.rows} series={pools.series} unit="bytes" />
          ) : (
            <NoData />
          )}
        </ChartCard>
        <ChartCard title="Quantum entropy produced" range="Last 24 hours" info={INFO.INFO_PRODUCED}>
          {produced.length ? <CategoryBarChart data={produced} unit="bytes" /> : <NoData />}
        </ChartCard>
      </div>
    </section>
  );
}
