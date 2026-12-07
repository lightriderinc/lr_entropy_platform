import AnalyticsContent, { AnalyticsContentSkeleton } from "@/components/analytics/AnalyticsContent";
import { Suspense } from "react";

export const metadata = {
  title: "Analytics | Light Rider Entropy",
};

export default function AnalyticsPage() {
  return (
    <div className="animate-fade-in-up">
      <div className="mb-12">
        <h1 className="text-2xl font-semibold text-gray-700">Analytics</h1>
        <p className="text-sm text-gray-500">Live health, quality and supply across every entropy source.</p>
      </div>
      <Suspense fallback={<AnalyticsContentSkeleton />}>
        <AnalyticsContent />
      </Suspense>
    </div>
  );
}
