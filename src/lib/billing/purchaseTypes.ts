// Purchase history contract between this app's UI and its own
// /api/billing/purchases route. Client-safe (types only). Rows match cloud's
// GET /api/billing/purchases.

export type PurchaseRecord = {
  id: string;
  amountCents: number;
  type: "one_time" | "plan_credit";
  createdAt: string;
};

/** GET /api/billing/purchases?cursor=... - newest first, cursor-paged. */
export type PurchaseHistoryPage = {
  purchases: PurchaseRecord[];
  nextCursor: string | null;
};
