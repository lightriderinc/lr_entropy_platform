"use client";

import { isOnline } from "@/lib/analytics/status";
import {
  createEmptyFilters,
  filterSources,
  type CatalogSource,
  type SourceFilterGroup,
  type SourceFilterState,
} from "@/lib/sources/filters";
import { useCallback, useEffect, useState } from "react";
import SourceDetailModal from "./detail/SourceDetailModal";
import SourceFilterBar from "./SourceFilterBar";
import SourceGrid from "./SourceGrid";
import SourceList from "./SourceList";
import SourceSearch from "./SourceSearch";
import ViewToggle, { type SourceView } from "./ViewToggle";

// sessionStorage-backed so the view choice survives navigating away and back
// within the tab without sticking around forever.
const VIEW_KEY = "lr:sources:view";

const isView = (value: string | null): value is SourceView => value === "cards" || value === "list";

/** Keeps ?source=<id> in the address bar in step with the open modal, so it can be shared. */
function syncSourceParam(id: string | null) {
  const url = new URL(window.location.href);
  if (id) url.searchParams.set("source", id);
  else url.searchParams.delete("source");
  window.history.replaceState(window.history.state, "", url);
}

export default function SourceCatalog({
  sources,
  now,
  initialSourceId = null,
}: {
  sources: CatalogSource[];
  now: number;
  initialSourceId?: string | null;
}) {
  const [view, setView] = useState<SourceView>("cards");
  const [filters, setFilters] = useState<SourceFilterState>(createEmptyFilters);
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(
    initialSourceId && sources.some((s) => s.id === initialSourceId) ? initialSourceId : null,
  );

  // Restore after mount, not in the initializer, so the server-rendered
  // markup and first client render still match.
  useEffect(() => {
    const storedView = sessionStorage.getItem(VIEW_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (isView(storedView)) setView(storedView);
  }, []);

  function changeView(next: SourceView) {
    setView(next);
    sessionStorage.setItem(VIEW_KEY, next);
  }

  function toggleFilter(group: SourceFilterGroup, value: string) {
    setFilters((prev) => {
      const values = new Set(prev[group]);
      if (values.has(value)) values.delete(value);
      else values.add(value);
      return { ...prev, [group]: values };
    });
  }

  const open = useCallback((id: string) => {
    setOpenId(id);
    syncSourceParam(id);
  }, []);

  const close = useCallback(() => {
    setOpenId(null);
    syncSourceParam(null);
  }, []);

  const shown = filterSources(sources, filters, query);
  const onlineCount = shown.filter((s) => isOnline(s.status)).length;
  const openSource = openId ? sources.find((s) => s.id === openId) : undefined;

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <span className="text-md text-gray-950">
          {shown.length} {shown.length === 1 ? "source" : "sources"}
          <span className="text-gray-500"> · {onlineCount} online</span>
        </span>

        <div className="flex flex-wrap items-center gap-3">
          <SourceFilterBar
            filters={filters}
            onToggle={toggleFilter}
            onClearGroup={(group) => setFilters((prev) => ({ ...prev, [group]: new Set() }))}
            onClearAll={() => setFilters(createEmptyFilters())}
          />
          <SourceSearch value={query} onChange={setQuery} />
          <ViewToggle view={view} onChange={changeView} />
        </div>
      </div>

      {shown.length === 0 ? (
        <div className="default-radius border border-dashed border-gray-200 bg-gray-50 p-16 text-center text-sm text-gray-500">
          No sources match.
        </div>
      ) : view === "list" ? (
        <SourceList sources={shown} now={now} onOpen={open} />
      ) : (
        <SourceGrid sources={shown} onOpen={open} />
      )}

      {openSource && <SourceDetailModal source={openSource} now={now} onClose={close} />}
    </>
  );
}
