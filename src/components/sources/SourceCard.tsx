import TiltCard from "@/components/ui/TiltCard";
import type { CatalogSource } from "@/lib/sources/filters";
import { AccessBadge, SourceStatusBadge, SourceTagBadge } from "./SourceStatus";

export default function SourceCard({ source, onOpen }: { source: CatalogSource; onOpen: () => void }) {
  // Greyed out only when there's nothing live to show yet.
  const placeholder = source.status === "coming_soon";
  return (
    <TiltCard
      onClick={onOpen}
      className={`flex flex-col justify-between border border-gray-100 default-radius p-4 bg-gray-100 cursor-pointer ${placeholder ? "opacity-70" : ""}`}
    >
      <div className="mb-2 flex flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          <h3 className={`text-base font-semibold leading-tight ${placeholder ? "text-gray-400" : ""}`}>{source.name}</h3>
          <SourceStatusBadge status={source.status} />
        </div>
        <p className={`mb-3 text-sm ${placeholder ? "text-gray-400" : "text-gray-600"}`}>{source.description}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <SourceTagBadge tag={source.tag} />
        <AccessBadge access={source.access} />
      </div>
    </TiltCard>
  );
}
