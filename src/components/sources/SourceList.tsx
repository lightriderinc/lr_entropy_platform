import { isLowQuality } from "@/lib/analytics/quality";
import { formatBytes, formatRelative } from "@/lib/dashboard/format";
import type { CatalogSource } from "@/lib/sources/filters";
import { AccessBadge, SourceStatusBadge, SourceTagBadge } from "./SourceStatus";

const TH = "whitespace-nowrap px-4 py-2 font-medium text-gray-700";
const TD = "whitespace-nowrap px-4 py-3 text-gray-700";

function Quality({ source: s }: { source: CatalogSource }) {
  if (s.quality === null) return <span className="text-gray-400">-</span>;
  const score = s.quality24h ?? s.quality;
  const low = s.batchBytes !== null && isLowQuality(score, s.batchBytes);
  return (
    <span className="inline-flex items-center gap-2">
      {low && <span className="rounded bg-amber-50 px-1.5 text-xs font-medium text-amber-700">Low</span>}
      {Math.round(score)}
    </span>
  );
}

export default function SourceList({
  sources,
  now,
  onOpen,
}: {
  sources: CatalogSource[];
  now: number;
  onOpen: (id: string) => void;
}) {
  return (
    <div className="overflow-x-auto default-radius border border-gray-100">
      <table className="w-full text-left text-sm">
        <thead className="bg-gray-100">
          <tr>
            <th className={TH}>Name</th>
            <th className={TH}>Type</th>
            <th className={TH}>Tag</th>
            <th className={TH}>Status</th>
            <th className={`${TH} text-right`}>Quality</th>
            <th className={`${TH} text-right`}>Produced</th>
            <th className={TH}>Last seen</th>
          </tr>
        </thead>
        <tbody>
          {sources.map((s) => (
            <tr
              key={s.id}
              onClick={() => onOpen(s.id)}
              className={`cursor-pointer border-b border-gray-100 transition-colors last:border-b-0 hover:bg-gray-50 ${s.status === "coming_soon" ? "opacity-70" : ""}`}
            >
              <td className={`${TD} font-medium text-gray-800`}>
                {/* The real control for keyboard and screen readers; the row click is a larger target. */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpen(s.id);
                  }}
                  className="cursor-pointer text-left hover:underline focus-visible:underline"
                >
                  {s.name}
                </button>
              </td>
              <td className="px-4 py-3 text-gray-700">{s.description}</td>
              <td className={TD}>
                <span className="flex gap-2">
                  <SourceTagBadge tag={s.tag} />
                  <AccessBadge access={s.access} />
                </span>
              </td>
              <td className={TD}>
                <SourceStatusBadge status={s.status} />
              </td>
              <td className={`${TD} text-right tabular-nums`}>
                <Quality source={s} />
              </td>
              <td className={`${TD} text-right tabular-nums`}>
                {s.bytesProduced === null ? <span className="text-gray-400">-</span> : formatBytes(s.bytesProduced)}
              </td>
              <td className={TD}>{formatRelative(s.lastSeen, now)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
