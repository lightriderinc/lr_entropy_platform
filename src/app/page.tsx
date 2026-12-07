import CreditsSummary from "@/components/billing/CreditsSummary";
import LowCreditsBanner from "@/components/billing/LowCreditsBanner";
import DashboardFooterLinks from "@/components/dashboard/DashboadFooterLinks";
import DashboardLatestSubmissions, {
  DashboardLatestSubmissionsSkeleton,
} from "@/components/dashboard/DashboardLatestSubmissions";
import QuickAccess from "@/components/QuickAccess";
import WelcomePage from "@/components/WelcomePage";
import { getSession } from "@/lib/auth/session";
import Image from "next/image";
import { Suspense } from "react";

export default async function DashboardPage() {
  const { isAuthenticated } = await getSession();

  return (
    <div className="flex flex-col h-full justify-between animate-fade-in-up">
      {!isAuthenticated && (
        <Image
          src="/LR-grid-bg.svg"
          alt=""
          aria-hidden="true"
          width={3815}
          height={2770}
          className="pointer-events-none select-none hidden xl:block absolute right-0 top-14 -z-10 h-full min-h-[800px] w-auto opacity-75"
        />
      )}

      {isAuthenticated && (
        <>
          <div className="mb-12">
            <h1 className="text-2xl font-semibold text-gray-700">Dashboard</h1>
            <p className="text-sm text-gray-500">
              Get started with quantum-backed randomness for your applications.
            </p>
          </div>
          <LowCreditsBanner />
          <div className="mb-12">
            <h2 className="mb-4 text-xl font-semibold text-gray-600">
              Credits
            </h2>
            <CreditsSummary historyLink />
          </div>
          <Suspense fallback={<DashboardLatestSubmissionsSkeleton />}>
            <DashboardLatestSubmissions />
          </Suspense>

          <QuickAccess />
        </>
      )}
      {!isAuthenticated && <WelcomePage />}

      <div className="flex flex-row gap-3 w-full justify-end pt-6 pb-2">
        <DashboardFooterLinks />
      </div>
    </div>
  );
}
