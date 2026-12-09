"use client";

import LRButton from "@/components/ui/LRButton";
import type { WalletEntry } from "@/lib/billing/cloudBilling";
import { useWallet } from "@/lib/billing/walletStore";
import { formatCredits } from "@/lib/entropy/pricing";
import { useState } from "react";
import { ledgerLabel } from "./ledgerLabels";

const HEADERS = ["Date", "Activity", "Credits"];

/**
 * Ledger history of the shared wallet, newest first, paged by cursor - every
 * credit movement on every Light Rider platform. Styled like the cloud
 * platform's UsageHistory.
 */
export default function UsageHistory() {
  const wallet = useWallet();
  const [more, setMore] = useState<WalletEntry[]>([]);
  const [cursor, setCursor] = useState<string | null | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [basis, setBasis] = useState(wallet.status === "ready" ? wallet.data : null);

  // A fresh first page (after a draw, a purchase, or a refresh) restarts
  // paging, so pages loaded against the old first page can't duplicate rows.
  const current = wallet.status === "ready" ? wallet.data : null;
  if (current !== basis) {
    setBasis(current);
    setMore([]);
    setCursor(undefined);
    setLoadError(null);
  }

  if (wallet.status === "error") {
    return <p className="text-sm text-red-500">Failed to load usage history.</p>;
  }

  const isLoading = wallet.status !== "ready";
  const entries = isLoading ? [] : [...wallet.data.entries, ...more];
  const next = isLoading ? null : cursor === undefined ? wallet.data.nextCursor : cursor;

  async function loadMore() {
    if (!next) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/billing/wallet?cursor=${encodeURIComponent(next)}`, { cache: "no-store" });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.message ?? body.error ?? `Request failed (${res.status}).`);
      setMore((m) => [...m, ...body.entries]);
      setCursor(body.nextCursor);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  if (!isLoading && entries.length === 0) {
    return (
      <div className="default-radius border border-dashed border-gray-200 bg-gray-50 p-16 text-center text-sm text-gray-500">
        No activity yet.
      </div>
    );
  }

  return (
    <div>
      <div className="overflow-x-auto default-radius border border-gray-100">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-100">
            <tr>
              {HEADERS.map((h) => (
                <th key={h} className="whitespace-nowrap px-4 py-2 font-medium text-gray-700">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className={isLoading ? "animate-pulse" : undefined}>
            {isLoading
              ? Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-b border-gray-100 last:border-0">
                    {HEADERS.map((h) => (
                      <td key={h} className="px-4 py-3">
                        <div className="h-4 w-20 rounded bg-gray-100" />
                      </td>
                    ))}
                  </tr>
                ))
              : entries.map((e) => (
                  <tr key={e.id} className="border-b border-gray-100 bg-white last:border-0">
                    <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                      {new Date(e.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-gray-700">{ledgerLabel(e)}</td>
                    <td
                      className={`whitespace-nowrap px-4 py-3 font-medium ${
                        e.amountCents < 0 ? "text-gray-800" : "text-green-700"
                      }`}
                    >
                      {e.amountCents > 0 ? "+" : "−"}
                      {formatCredits(Math.abs(e.amountCents))}
                    </td>
                  </tr>
                ))}
          </tbody>
        </table>
      </div>

      {loadError && <p className="mt-3 text-sm text-red-500">{loadError}</p>}

      {next && (
        <div className="mt-3 flex justify-center">
          <LRButton type="button" variant="secondary-outline" onClick={loadMore} disabled={loading}>
            {loading ? "Loading…" : "Load more"}
          </LRButton>
        </div>
      )}
    </div>
  );
}
