"use client";

import FilterBar, { type FilterGroup } from "@/components/ui/FilterBar";
import type { SourceFilterGroup, SourceFilterState } from "@/lib/sources/filters";

const FILTER_GROUPS: FilterGroup<SourceFilterGroup>[] = [
  {
    key: "tag",
    label: "Type",
    options: [
      { value: "QPU", label: "QPU" },
      { value: "QRNG", label: "QRNG" },
      { value: "Hardware RNG", label: "Hardware RNG" },
      { value: "Beacon", label: "Beacon" },
    ],
  },
  {
    key: "status",
    label: "Status",
    options: [
      { value: "online", label: "Online" },
      { value: "offline", label: "Offline or not reporting" },
      { value: "disabled", label: "Disabled" },
    ],
  },
  {
    key: "access",
    label: "Access",
    options: [
      { value: "direct", label: "Selectable on Get Entropy" },
      { value: "pools_only", label: "Pools only" },
      { value: "coming_soon", label: "Coming soon" },
    ],
  },
];

export default function SourceFilterBar({
  filters,
  onToggle,
  onClearGroup,
  onClearAll,
}: {
  filters: SourceFilterState;
  onToggle: (group: SourceFilterGroup, value: string) => void;
  onClearGroup: (group: SourceFilterGroup) => void;
  onClearAll: () => void;
}) {
  return (
    <FilterBar
      label="Filter"
      align="right"
      groups={FILTER_GROUPS}
      filters={filters}
      onToggle={onToggle}
      onClearGroup={onClearGroup}
      onClearAll={onClearAll}
    />
  );
}
