"use client";

import PurchaseHistoryTable from "@/components/billing/PurchaseHistoryTable";
import UsageHistory from "@/components/billing/UsageHistory";
import TabBar from "@/components/ui/TabBar";
import { useState } from "react";

const TABS = [
  { id: "purchases", label: "Purchase History" },
  { id: "usage", label: "Usage History" },
] as const;

type Tab = (typeof TABS)[number]["id"];

/** Payment & History's two history views, as on the cloud platform. */
export default function PaymentHistoryTabs() {
  const [tab, setTab] = useState<Tab>("purchases");

  return (
    <div>
      <TabBar tabs={TABS} activeTab={tab} onTabChange={setTab} />
      <div role="tabpanel">{tab === "purchases" ? <PurchaseHistoryTable /> : <UsageHistory />}</div>
    </div>
  );
}
