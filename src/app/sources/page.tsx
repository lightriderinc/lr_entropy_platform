import SourceCatalog from "@/components/sources/SourceCatalog";
import { getSourceCatalog } from "@/lib/sources/catalog";

export const metadata = {
  title: "Sources | Light Rider Entropy",
};

export default async function SourcesPage({ searchParams }: { searchParams: Promise<{ source?: string }> }) {
  const [{ sources, now }, { source }] = await Promise.all([getSourceCatalog(), searchParams]);

  return (
    <div>
      <div className="mb-12">
        <h1 className="text-2xl font-semibold text-gray-700">Entropy Sources</h1>
        <p className="text-sm text-gray-500">Quantum and classical entropy sources, with live status.</p>
      </div>

      <SourceCatalog sources={sources} now={now} initialSourceId={typeof source === "string" ? source : null} />
    </div>
  );
}
