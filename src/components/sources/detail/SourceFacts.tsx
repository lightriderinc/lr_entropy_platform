import { formatBatch } from "@/lib/analytics/quality";
import { formatBytes, formatRelative } from "@/lib/dashboard/format";
import type { CatalogSource } from "@/lib/sources/filters";

type Fact = { label: string; value: string };

function facts(s: CatalogSource, now: number): Fact[] {
  const out: Fact[] = [];
  // Only when the headline above shows the 24 h average instead.
  if (s.quality !== null && s.quality24h !== null) out.push({ label: "Latest score", value: String(Math.round(s.quality)) });
  if (s.batchBytes !== null) out.push({ label: "Batch size", value: formatBatch(s.batchBytes) });
  if (s.produced24h !== null) out.push({ label: "Produced, 24 h", value: formatBytes(s.produced24h) });
  if (s.bytesProduced !== null) out.push({ label: "Produced, all time", value: formatBytes(s.bytesProduced) });
  if (s.ringBytes !== null) out.push({ label: "Ready to draw", value: formatBytes(s.ringBytes) });
  if (s.pool) out.push({ label: "Feeds", value: s.pool });
  if (s.lastSeen) out.push({ label: "Last seen", value: formatRelative(s.lastSeen, now) });
  return out;
}

export default function SourceFacts({ source, now }: { source: CatalogSource; now: number }) {
  const list = facts(source, now);
  if (list.length === 0) return null;
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
      {list.map((f) => (
        <div key={f.label}>
          <dt className="text-xs text-gray-500">{f.label}</dt>
          <dd className="text-sm font-medium tabular-nums text-gray-800">{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}
