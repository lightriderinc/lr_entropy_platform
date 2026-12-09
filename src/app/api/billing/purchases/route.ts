import { NextRequest, NextResponse } from "next/server";
import { requireLogtoUser } from "@/lib/auth/session";
import { BillingUnavailableError, ReauthRequiredError } from "@/lib/billing/cloudBilling";
import { getPurchaseHistory } from "@/lib/billing/purchases";

export const runtime = "nodejs";
// Per-user and changes with every purchase: never cache.
export const dynamic = "force-dynamic";

/**
 * GET /api/billing/purchases?cursor=...  -> PurchaseHistoryPage
 * The signed-in user's credit purchases (one-time checkouts and plan credits),
 * read from the shared wallet ledger. See lib/billing/purchases.ts.
 */
export async function GET(request: NextRequest) {
  try {
    await requireLogtoUser();
  } catch {
    return NextResponse.json({ error: "sign_in_required", message: "Not signed in." }, { status: 401 });
  }
  try {
    return NextResponse.json(await getPurchaseHistory(request.nextUrl.searchParams.get("cursor")));
  } catch (err) {
    if (err instanceof ReauthRequiredError) {
      return NextResponse.json(
        { error: "reauth_required", message: "Please sign out and sign in again." },
        { status: 401 },
      );
    }
    if (!(err instanceof BillingUnavailableError)) throw err;
    console.error("[billing] purchases failed:", err);
    return NextResponse.json(
      { error: "billing_unavailable", message: "Purchase history could not be loaded right now." },
      { status: 503 },
    );
  }
}
