"use client";

import FilterBar, { type FilterGroup } from "@/components/ui/FilterBar";
import { poolKeyLabel } from "@/lib/receipts/pools";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { FaDice } from "react-icons/fa6";
import { MdArrowForward } from "react-icons/md";
import { PiReceiptFill } from "react-icons/pi";
import { MODE_FILTERS, STATUS_LABELS } from "./labels";
import ReceiptDetail from "./ReceiptDetail";

type Row = {
  drawId: string;
  createdAt: string;
  mode: string;
  bytes: number;
  costTokens: number;
  status: string;
  requestId: string | null;
  poolId: string | null;
  /** Pool key (lib/receipts/pools.ts); null for a draw without a receipt. */
  pool: string | null;
  contributingSources: string[];
};

type Page = { rows: Row[]; nextCursor: string | null; pools: string[] | null };

type FilterKey = "mode" | "pool";
type Filters = Record<FilterKey, Set<string>>;

const emptyFilters = (): Filters => ({ mode: new Set(), pool: new Set() });

async function fetchPage(params: {
  cursor?: string | null;
  filters: Filters;
}): Promise<Page> {
  const q = new URLSearchParams();
  if (params.cursor) q.set("cursor", params.cursor);
  MODE_FILTERS.filter((m) => params.filters.mode.has(m.value)).forEach((m) =>
    m.modes.forEach((mode) => q.append("mode", mode)),
  );
  params.filters.pool.forEach((p) => q.append("pool", p));
  const res = await fetch(`/api/receipts?${q}`, { cache: "no-store" });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

const HEADERS = ["Request ID", "Time", "Pool", "Bytes", "Status"];

/** First 8 chars of the request id — the full id is still in the DOM via `title`. */
function shortId(id: string): string {
  return `${id.slice(0, 8)}…`;
}

const STATUS_STYLES: Record<string, string> = {
  delivered: "bg-emerald-600 text-white",
  settled: "bg-emerald-600 text-white",
  failed: "bg-gray-100 text-gray-600",
};

function RowSkeleton() {
  return (
    <tr className="border-b border-gray-100 last:border-0">
      {HEADERS.map((_, i) => (
        <td key={i} className="px-4 py-3">
          <div className="h-4 w-16 rounded bg-gray-100" />
        </td>
      ))}
    </tr>
  );
}

/** The signed-in user's receipts: newest first, filterable, paged. */
export default function ReceiptsBrowser({
  initialRequestId,
}: {
  initialRequestId: string | null;
}) {
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [pools, setPools] = useState<string[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [loadingMore, setLoadingMore] = useState(false);
  const [open, setOpen] = useState<string | null>(initialRequestId);

  const load = useCallback((f: Filters) => {
    fetchPage({ filters: f })
      .then((page) => {
        setRows(page.rows);
        setNext(page.nextCursor);
        if (page.pools) setPools(page.pools);
        setState("ready");
      })
      .catch(() => setState("error"));
  }, []);

  useEffect(() => {
    load(emptyFilters());
  }, [load]);

  function applyFilters(nextFilters: Filters) {
    setFilters(nextFilters);
    setState("loading");
    load(nextFilters);
  }

  function toggleFilter(group: FilterKey, value: string) {
    const values = new Set(filters[group]);
    if (values.has(value)) {
      values.delete(value);
    } else {
      values.add(value);
    }
    applyFilters({ ...filters, [group]: values });
  }

  async function loadMore() {
    if (!next) return;
    setLoadingMore(true);
    try {
      const page = await fetchPage({ cursor: next, filters });
      setRows((r) => [...r, ...page.rows]);
      setNext(page.nextCursor);
    } catch {
      setState("error");
    } finally {
      setLoadingMore(false);
    }
  }

  const filterGroups: FilterGroup<FilterKey>[] = [
    {
      key: "mode",
      label: "Mode",
      options: MODE_FILTERS.map(({ value, label }) => ({ value, label })),
    },
    {
      key: "pool",
      label: "Pool",
      options: pools.map((p) => ({ value: p, label: poolKeyLabel(p) })),
    },
  ];
  const hasFilters = filters.mode.size > 0 || filters.pool.size > 0;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <span className="text-md text-gray-950">
          {state === "ready" &&
            `${rows.length}${next ? "+" : ""} ${rows.length === 1 && !next ? "Receipt" : "Receipts"}`}
        </span>
        <FilterBar
          label="Filter receipts"
          align="right"
          groups={filterGroups}
          filters={filters}
          onToggle={toggleFilter}
          onClearGroup={(group) =>
            applyFilters({ ...filters, [group]: new Set() })
          }
          onClearAll={() => applyFilters(emptyFilters())}
        />
      </div>

      {state === "error" && (
        <p className="text-sm text-red-500">
          Receipts could not be loaded right now.
        </p>
      )}

      {state === "ready" && rows.length === 0 && (
        <div className="default-radius border border-dashed border-gray-200 bg-gray-50 p-16 text-center text-sm text-gray-500">
          <div className="mb-3 flex items-center justify-center text-6xl text-gray-200">
            <PiReceiptFill />
          </div>
          {hasFilters && "No receipts match the selected filters."}
          {!hasFilters && (
            <>
              <h3 className="text-lg font-semibold text-gray-700 mb-2">
                Submit your first entropy request
              </h3>
              <div className="mb-6">
                <span>
                  Every draw you make will be listed here with its signed receipt.
                </span>
              </div>

              <div>
                <Link
                  href="/entropy"
                  className="inline-flex w-fit items-center gap-1.5 default-radius text-sm font-medium text-gray-700 transition-colors"
                >
                  <FaDice className="text-xl text-gray-400" />
                  <span className="brand-link flex flex-row inline-flex items-center gap-1">
                    {" "}
                    Get Entropy <MdArrowForward className="text-xs" />
                  </span>
                </Link>
              </div>
            </>
          )}
        </div>
      )}

      {(state === "loading" || (state === "ready" && rows.length > 0)) && (
        <div className="overflow-x-auto default-radius border border-gray-100">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-100">
              <tr>
                {HEADERS.map((h, i) => (
                  <th
                    key={i}
                    className="whitespace-nowrap px-4 py-2 font-medium text-gray-700"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody
              className={state === "loading" ? "animate-pulse" : undefined}
            >
              {state === "loading"
                ? Array.from({ length: 5 }).map((_, i) => (
                    <RowSkeleton key={i} />
                  ))
                : rows.map((r) => (
                    <tr
                      key={r.drawId}
                      onClick={
                        r.requestId ? () => setOpen(r.requestId) : undefined
                      }
                      className={[
                        "border-b border-gray-100 bg-white transition-colors last:border-0",
                        r.requestId ? "cursor-pointer hover:bg-gray-50" : "",
                      ].join(" ")}
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-gray-500">
                        {r.requestId ? (
                          <span title={r.requestId}>
                            {shortId(r.requestId)}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                        {new Date(r.createdAt).toLocaleString()}
                      </td>
                      <td
                        className="max-w-xs truncate whitespace-nowrap px-4 py-3 text-sm text-gray-500"
                        title={r.poolId ?? undefined}
                      >
                        {r.pool ? poolKeyLabel(r.pool) : "—"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                        {r.bytes.toLocaleString()}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded px-2.5 py-0.5 text-xs font-medium ${
                            STATUS_STYLES[r.status] ??
                            "bg-gray-100 text-gray-600"
                          }`}
                        >
                          {STATUS_LABELS[r.status] ?? r.status}
                        </span>
                      </td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
      )}

      {next && state === "ready" && (
        <div className="mt-4 flex justify-center">
          <button
            type="button"
            onClick={loadMore}
            disabled={loadingMore}
            className="default-radius border border-gray-100 bg-white px-3 py-1.5 text-sm text-gray-500 transition-colors hover:bg-gray-50 cursor-pointer disabled:cursor-default"
          >
            {loadingMore ? "Loading…" : "Load more"}
          </button>
        </div>
      )}

      {open && <ReceiptDetail requestId={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
