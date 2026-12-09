"use client";

import LRButton from "@/components/ui/LRButton";
import type { PurchaseHistoryPage, PurchaseRecord } from "@/lib/billing/purchaseTypes";
import { useWallet } from "@/lib/billing/walletStore";
import { formatUsd } from "@/lib/entropy/pricing";
import { useEffect, useState } from "react";

/**
 * Credit purchases (one-time checkouts and plan credits), ported from the
 * cloud platform's PurchaseHistoryTable. Reads this app's
 * /api/billing/purchases, newest first and cursor-paged. Reloads whenever the
 * shared wallet is re-read, so a completed checkout shows up at once.
 */

async function fetchPage(cursor: string | null): Promise<PurchaseHistoryPage> {
  const qs = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
  const res = await fetch(`/api/billing/purchases${qs}`, { cache: "no-store" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message ?? data.error ?? `Request failed (${res.status}).`);
  return data as PurchaseHistoryPage;
}

const HEADERS = ["Date", "Description", "Amount"];

type State = { purchases: PurchaseRecord[]; nextCursor: string | null; error: string | null };

export default function PurchaseHistoryTable() {
  const [state, setState] = useState<State | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  // A new wallet read (after a purchase, a refocus) may mean a new purchase.
  const wallet = useWallet();
  const walletData = wallet.status === "ready" ? wallet.data : null;
  const [walletVersion, setWalletVersion] = useState(0);
  const [seenWallet, setSeenWallet] = useState(walletData);
  if (walletData !== seenWallet) {
    setSeenWallet(walletData);
    setWalletVersion((v) => v + 1);
  }

  useEffect(() => {
    let cancelled = false;
    fetchPage(null)
      .then((page) => {
        if (!cancelled) setState({ purchases: page.purchases, nextCursor: page.nextCursor, error: null });
      })
      .catch((err: unknown) => {
        if (!cancelled) setState({ purchases: [], nextCursor: null, error: err instanceof Error ? err.message : String(err) });
      });
    return () => {
      cancelled = true;
    };
  }, [walletVersion]);

  async function loadMore() {
    if (!state?.nextCursor) return;
    setLoadingMore(true);
    try {
      const page = await fetchPage(state.nextCursor);
      setState((s) => (s ? { ...s, purchases: [...s.purchases, ...page.purchases], nextCursor: page.nextCursor } : s));
    } catch (err) {
      setState((s) => (s ? { ...s, error: err instanceof Error ? err.message : String(err) } : s));
    } finally {
      setLoadingMore(false);
    }
  }

  // Only the first load shows skeletons; a background reload keeps rows on screen.
  const isLoading = state === null;

  if (!isLoading && state.error) {
    return <p className="text-sm text-red-500">{state.error}</p>;
  }

  if (!isLoading && state.purchases.length === 0) {
    return (
      <div className="default-radius border border-dashed border-gray-200 bg-gray-50 p-16 text-center text-sm text-gray-500">
        No transactions yet.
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
              : state.purchases.map((p) => (
                  <tr key={p.id} className="border-b border-gray-100 bg-white last:border-0">
                    <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                      {new Date(p.createdAt).toLocaleString()}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                      {p.type === "plan_credit" ? "Plan credit" : "Credit purchase"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-gray-700">{formatUsd(p.amountCents)}</td>
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
      {!isLoading && state.nextCursor && (
        <div className="mt-3 flex justify-center">
          <LRButton variant="secondary-outline" onClick={loadMore} disabled={loadingMore}>
            {loadingMore ? "Loading…" : "Load more"}
          </LRButton>
        </div>
      )}
    </div>
  );
}
