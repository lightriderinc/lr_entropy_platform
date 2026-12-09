import SignInRequired from "@/components/auth/SignInRequired";
import PaymentHistoryTabs from "@/components/billing/PaymentHistoryTabs";
import PaymentMethodCard from "@/components/billing/PaymentMethodCard";
import WalletAutoRefresh from "@/components/billing/WalletAutoRefresh";
import { getSession } from "@/lib/auth/session";

export const metadata = { title: "Payment & History | Light Rider Entropy" };

/**
 * Payment & History, mirroring cloud's /settings/payment-and-history: the
 * payment method, then Purchase History and Usage History tabs. Both histories
 * come from the shared wallet ledger (see lib/billing/purchases.ts).
 */
export default async function PaymentAndHistoryPage() {
  const { isAuthenticated } = await getSession();
  if (!isAuthenticated) return <SignInRequired target="your payment history" />;

  return (
    <div className="animate-fade-in-up">
      <h1 className="text-2xl font-semibold text-gray-700">Payment &amp; History</h1>
      <p className="mb-12 text-sm text-gray-600">
        Manage payment methods and view your purchase and usage history.
      </p>

      <WalletAutoRefresh />
      <div className="flex flex-col gap-8">
        <PaymentMethodCard />
        <PaymentHistoryTabs />
      </div>
    </div>
  );
}
