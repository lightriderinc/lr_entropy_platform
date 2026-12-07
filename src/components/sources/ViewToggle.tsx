"use client";

import { MdGridView, MdViewList } from "react-icons/md";

export type SourceView = "cards" | "list";

const BASE = "flex h-8 w-8 items-center justify-center default-radius text-lg transition-colors cursor-pointer";
const ON = "bg-gray-700 text-white";
const OFF = "text-gray-500 hover:bg-gray-100";

const OPTIONS = [
  { view: "cards", label: "Card view", Icon: MdGridView },
  { view: "list", label: "List view", Icon: MdViewList },
] as const;

export default function ViewToggle({ view, onChange }: { view: SourceView; onChange: (v: SourceView) => void }) {
  return (
    <div className="flex items-center gap-1 default-radius border border-gray-100 p-1">
      {OPTIONS.map(({ view: v, label, Icon }) => (
        <button
          key={v}
          type="button"
          aria-label={label}
          aria-pressed={view === v}
          onClick={() => onChange(v)}
          className={`${BASE} ${view === v ? ON : OFF}`}
        >
          <Icon />
        </button>
      ))}
    </div>
  );
}
