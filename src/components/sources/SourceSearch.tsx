"use client";

import { MdClose, MdSearch } from "react-icons/md";

export default function SourceSearch({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className="relative flex items-center">
      <span className="sr-only">Search sources</span>
      <MdSearch className="pointer-events-none absolute left-2.5 text-gray-400" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search"
        className="w-44 default-radius border border-gray-100 bg-white py-1.5 pl-8 pr-7 text-sm text-gray-700 placeholder:text-gray-400 focus:border-gray-300 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => onChange("")}
          className="absolute right-1.5 flex h-5 w-5 items-center justify-center text-gray-400 hover:text-gray-600"
        >
          <MdClose className="text-sm" />
        </button>
      )}
    </label>
  );
}
