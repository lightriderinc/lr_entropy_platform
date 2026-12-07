import AnalyticsOverview, { AnalyticsOverviewSkeleton } from "@/components/analytics/AnalyticsOverview";
import AttentionList from "@/components/analytics/AttentionList";
import QualityComparison from "@/components/analytics/QualityComparison";
import SupplyPanels from "@/components/analytics/SupplyPanels";
import * as INFO from "@/components/analytics/info";
import { loadAnalytics } from "@/lib/analytics/data";

/** Everything below the Analytics page header, once EMS and the database are read. */
export default async function AnalyticsContent() {
  const data = await loadAnalytics();

  return (
    <div className="flex flex-col gap-12">
      <div className="flex flex-col gap-4">
        <AnalyticsOverview overview={data.overview} />
        <AttentionList items={data.attention} />
      </div>
      <QualityComparison
        series={data.quality}
        unknownBatch={data.unknownBatch}
        compareInfo={INFO.INFO_COMPARE}
        trendInfo={INFO.INFO_TREND}
      />
      <SupplyPanels pools={data.pools} produced={data.produced} />
    </div>
  );
}

export function AnalyticsContentSkeleton() {
  return (
    <div className="flex flex-col gap-12">
      <AnalyticsOverviewSkeleton />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="default-radius h-80 animate-pulse bg-gray-50" />
        <div className="default-radius h-80 animate-pulse bg-gray-50" />
      </div>
    </div>
  );
}
