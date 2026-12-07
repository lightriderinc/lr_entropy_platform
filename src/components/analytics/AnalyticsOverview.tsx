import StatCard from "@/components/StatCard";
import SourceMixDonut from "@/components/analytics/SourceMixDonut";
import * as INFO from "@/components/analytics/info";
import InfoPopover from "@/components/dashboard/InfoPopover";
import type { Overview } from "@/lib/analytics/data";
import { formatBytes } from "@/lib/dashboard/format";

// "Sources online" (with the source mix) fills the left half; the other four
// cards sit 2x2 on the right.
const GRID = "grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 lg:grid-cols-4";
const FEATURE = "min-[420px]:col-span-2 lg:row-span-2";

const bytes = (n: number | null) => (n === null ? "-" : formatBytes(n));

function onlineSub(o: Overview): string {
  if (o.total === null) return "Status unavailable";
  const parts = [
    o.notReporting && `${o.notReporting} not reporting`,
    o.offline && `${o.offline} offline`,
    o.disabled && `${o.disabled} disabled`,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : "All reporting";
}

function qualityValue(low: string[] | null): { value: string; sub: string } {
  if (low === null) return { value: "-", sub: "Status unavailable" };
  if (low.length === 0) return { value: "Normal", sub: "All sources in range" };
  return { value: `${low.length} low`, sub: low.join(", ") };
}

function SourcesOnlineCard({ overview: o }: { overview: Overview }) {
  const label = "Sources online";
  return (
    <div
      className={`default-radius relative flex flex-col gap-4 overflow-hidden bg-gray-50 p-4 ${FEATURE}`}
    >
      <div>
        <span className="mb-2 flex items-center gap-1 text-md font-semibold text-gray-300">
          {label}
          <InfoPopover title={label}>{INFO.INFO_ONLINE}</InfoPopover>
        </span>

        <span className="block text-2xl font-semibold text-gray-800">
          {o.total === null ? "-" : `${o.online} of ${o.total}`}
        </span>
        {/* <span className="mt-1 block text-sm text-gray-500">{onlineSub(o)}</span> */}
        {o.mix.length > 0 && (
          <div className="flex flex-1 flex-col justify-center mt-3">
            {/* <span className="mb-2 text-sm font-medium text-gray-500">
              Source mix
            </span> */}
            <SourceMixDonut data={o.mix} />
          </div>
        )}
      </div>
    </div>
  );
}

/** Headline figures: source status, quality check, signing and pool levels. */
export default function AnalyticsOverview({
  overview: o,
}: {
  overview: Overview;
}) {
  const quality = qualityValue(o.lowQuality);
  return (
    <div className={GRID}>
      <SourcesOnlineCard overview={o} />
      <StatCard
        label="Quality check"
        value={quality.value}
        sub={quality.sub}
        info={INFO.INFO_QUALITY_CHECK}
      />{" "}
      <StatCard
        label="Receipt signing"
        value={o.signingAlg ?? "-"}
        info={INFO.INFO_SIGNING}
      />
      <StatCard
        label="Quantum-verified pool"
        value={bytes(o.qvPoolBytes)}
        sub="Ready to serve"
        info={INFO.INFO_POOL}
      />
      <StatCard
        label="Highest-quality pool"
        value={bytes(o.hqPoolBytes)}
        sub="Ready to serve"
        info={INFO.INFO_POOL}
      />
    </div>
  );
}

export function AnalyticsOverviewSkeleton() {
  return (
    <div className={GRID}>
      <div
        className={`default-radius h-60 animate-pulse bg-gray-50 lg:h-auto ${FEATURE}`}
      />
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="default-radius h-28 animate-pulse bg-gray-50" />
      ))}
    </div>
  );
}
