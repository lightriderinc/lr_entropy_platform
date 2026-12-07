"use client";

import ReceiptDetail from "@/components/receipts/ReceiptDetail";
import { STATUS_LABELS, STATUS_STYLES } from "@/components/receipts/labels";
import type { ReceiptRow } from "@/lib/draws/store";
import { poolKeyLabel } from "@/lib/receipts/pools";
import { useState } from "react";

const ROW_CLASS =
  "flex w-full items-end justify-between gap-4 default-radius border border-gray-100 bg-gray-100 p-3 text-left";

function RowContent({ row }: { row: ReceiptRow }) {
  return (
    <>
      <div className="min-w-0">
        <p className="truncate font-mono text-xs text-gray-400">
          {row.requestId ?? "—"}
        </p>
        <p className="mt-1 font-medium text-sm text-gray-600">
          {row.pool ? poolKeyLabel(row.pool) : "—"} ·{" "}
          {row.bytes.toLocaleString()} bytes
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <span
          className={`inline-flex items-center rounded px-2.5 py-0.5 text-xs font-medium ${
            STATUS_STYLES[row.status] ?? "bg-gray-100 text-gray-600"
          }`}
        >
          {STATUS_LABELS[row.status] ?? row.status}
        </span>
        <span className="text-xs text-gray-500 font-medium">
          {new Date(row.createdAt).toLocaleString()}
        </span>
      </div>
    </>
  );
}

/** The latest receipts as cards; a card with a receipt opens its detail. */
export default function DashboardLatestSubmissionsList({
  rows,
}: {
  rows: ReceiptRow[];
}) {
  const [open, setOpen] = useState<string | null>(null);

  return (
    <>
      <ul className="mt-5 flex flex-col gap-2">
        {rows.map((row) => {
          const requestId = row.requestId;
          return (
            <li key={row.drawId}>
              {requestId ? (
                <button
                  type="button"
                  onClick={() => setOpen(requestId)}
                  className={`${ROW_CLASS} transition-colors card-hover-primary cursor-pointer`}
                >
                  <RowContent row={row} />
                </button>
              ) : (
                <div className={ROW_CLASS}>
                  <RowContent row={row} />
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {open && <ReceiptDetail requestId={open} onClose={() => setOpen(null)} />}
    </>
  );
}
