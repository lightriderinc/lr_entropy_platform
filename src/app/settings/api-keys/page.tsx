import ApiKeyPanel from "@/components/apiKey/ApiKeyPanel";
import SignInRequired from "@/components/auth/SignInRequired";
import InfoBox from "@/components/InfoBox";
import { getSession } from "@/lib/auth/session";
import Link from "next/link";

export const metadata = { title: "API key | Light Rider Entropy" };

/**
 * Settings > API key: the account's ONE Light Rider API key, managed here
 * through cloud (lib/billing/cloudBilling.ts apiKeyAccount). It is the same
 * key the other Light Rider platforms use, so a change here applies to all of
 * them immediately. Light Rider Cloud has no API keys page of its own, so this
 * page is where the key is managed for the entropy platform.
 */
export default async function ApiKeyPage() {
  const { isAuthenticated } = await getSession();
  if (!isAuthenticated) return <SignInRequired target="your API key" />;

  return (
    <div className="animate-fade-in-up flex max-w-3xl flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold text-gray-700">API Keys</h1>
        <p className="mb-12 text-sm text-gray-600">
          Access and manage your Light Rider API keys.
        </p>
      </div>

      <InfoBox>
        Your Light Rider API Key is used to authenticate and track your submissions. <br/> It can also spend credits
        on other Light Rider Cloud solutions (QPU jobs, reservations). Keep it secret, and
        rotate it if it is ever exposed.
      </InfoBox>
      <ApiKeyPanel />

      <p className="text-sm text-gray-600">
        Draws made with your API key are charged to your Light Rider credits at the
        website price (1 credit per 256 bytes). See the{" "}
        <Link
          href="/developers"
          className="font-medium text-blue-600 underline hover:text-[var(--brand-primary)]"
        >
          quickstart
        </Link>{" "}
        for copy-paste examples.
      </p>
    </div>
  );
}
