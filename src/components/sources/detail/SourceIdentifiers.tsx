"use client";

import CopyButton from "@/components/ui/CopyButton";
import type { CatalogSource } from "@/lib/sources/filters";

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <div className="text-xs text-gray-500">{label}</div>
        <code className="block truncate text-sm text-gray-800">{value}</code>
      </div>
      <CopyButton value={value} label={null} className="h-8 w-8 shrink-0" />
    </div>
  );
}

/** Names to use in API calls. The alias only exists for sources that can be drawn from directly. */
export default function SourceIdentifiers({ source: s }: { source: CatalogSource }) {
  return (
    <div className="flex flex-col gap-3">
      {s.alias && s.access === "direct" && <Row label="API name" value={s.alias} />}
      <Row label="Source ID" value={s.id} />
    </div>
  );
}
