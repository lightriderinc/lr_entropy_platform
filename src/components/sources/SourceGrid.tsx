import type { CatalogSource } from "@/lib/sources/filters";
import SourceCard from "./SourceCard";

export default function SourceGrid({
  sources,
  onOpen,
}: {
  sources: CatalogSource[];
  onOpen: (id: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {sources.map((s) => (
        <SourceCard key={s.id} source={s} onOpen={() => onOpen(s.id)} />
      ))}
    </div>
  );
}
