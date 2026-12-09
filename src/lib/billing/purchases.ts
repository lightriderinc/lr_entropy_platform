import { cloudBilling, isBillingDisabledForDev } from "./cloudBilling";
import type { PurchaseHistoryPage, PurchaseRecord } from "./purchaseTypes";

// Purchase history, server-only. Cloud's own Payment & History reads its
// purchases straight from the credit ledger (GET /api/billing/purchases):
// positive entries other than signup credits, transfers received, referral
// rewards, entropy refunds and quantum job refunds. Cloud has no internal
// endpoint for that, so this reads the same rows out of the shared wallet
// ledger this app already gets, with the same rule.

const EXCLUDED_PREFIXES = [
  "transfer_received:",
  "referral_reward:",
  "entropy:refund:",
  "quantum_job_refund:",
];
const HISTORY_PAGE_SIZE = 20;
/** Ledger pages (50 rows each) one history request may scan for purchases. */
const LEDGER_SCAN_PAGES = 10;

function isPurchase(e: { amountCents: number; reason: string }): boolean {
  if (e.amountCents <= 0 || e.reason === "signup_credit") return false;
  return !EXCLUDED_PREFIXES.some((p) => e.reason.startsWith(p));
}

/**
 * One page of purchases, newest first. Scans at most LEDGER_SCAN_PAGES ledger
 * pages per request; the returned cursor resumes the scan where it stopped.
 */
export async function getPurchaseHistory(cursor: string | null): Promise<PurchaseHistoryPage> {
  if (isBillingDisabledForDev()) return { purchases: [], nextCursor: null };

  const purchases: PurchaseRecord[] = [];
  let next = cursor;
  for (let scanned = 0; scanned < LEDGER_SCAN_PAGES; scanned++) {
    const { data } = await cloudBilling.wallet(next);
    for (const e of data.entries ?? []) {
      if (!isPurchase(e)) continue;
      purchases.push({
        id: e.id,
        amountCents: e.amountCents,
        type: e.reason.startsWith("plan_credit:") ? "plan_credit" : "one_time",
        createdAt: e.createdAt,
      });
      // The wallet cursor is "the last row seen", so any row id resumes here.
      if (purchases.length === HISTORY_PAGE_SIZE) return { purchases, nextCursor: e.id };
    }
    if (!data.nextCursor) return { purchases, nextCursor: null };
    next = data.nextCursor;
  }
  return { purchases, nextCursor: next };
}
