import type { AttentionItem } from "@/lib/analytics/data";
import Link from "next/link";
import { MdChevronRight, MdWarningAmber } from "react-icons/md";

/** Sources that need a look, each linking to its details. Renders nothing when all is well. */
export default function AttentionList({ items }: { items: AttentionItem[] }) {
  if (items.length === 0) return null;
  return (
    <section className="default-radius border border-amber-200 bg-amber-50/60 p-4">
      <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-amber-800">
        <MdWarningAmber className="text-lg" />
        {items.length === 1 ? "1 source needs attention" : `${items.length} sources need attention`}
      </h2>
      <ul className="divide-y divide-amber-100">
        {items.map((item) => (
          <li key={`${item.id}:${item.issue}`}>
            <Link
              href={`/sources?source=${encodeURIComponent(item.id)}`}
              className="group flex items-center gap-3 py-2 text-sm"
            >
              <span className="font-medium text-gray-800">{item.name}</span>
              <span className="text-gray-600">{item.issue}</span>
              <MdChevronRight className="ml-auto shrink-0 text-gray-400 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
