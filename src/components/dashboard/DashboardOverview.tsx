import AnalyticsOverview, { AnalyticsOverviewSkeleton } from "@/components/analytics/AnalyticsOverview";
import { loadAnalytics } from "@/lib/analytics/data";
import Link from "next/link";
import { MdArrowForward } from "react-icons/md";

function Heading() {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="text-xl font-semibold text-gray-600">Platform status</h2>
      <Link
        href="/analytics"
        className="flex items-center gap-1 text-sm font-medium text-gray-500 transition-colors hover:text-gray-800"
      >
        View analytics
        <MdArrowForward />
      </Link>
    </div>
  );
}

/** The Analytics overview cards, with a link to the full page. */
export default async function DashboardOverview() {
  const { overview } = await loadAnalytics();
  return (
    <section className="mb-12">
      <Heading />
      <AnalyticsOverview overview={overview} />
    </section>
  );
}

export function DashboardOverviewSkeleton() {
  return (
    <section className="mb-12">
      <Heading />
      <AnalyticsOverviewSkeleton />
    </section>
  );
}
