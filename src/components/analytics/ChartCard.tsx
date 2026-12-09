import InfoPopover from "@/components/dashboard/InfoPopover";

/** A titled panel for one chart, with an optional "ⓘ", time range and footnote. */
export default function ChartCard({
  title,
  range,
  info,
  footnote,
  className = "",
  children,
}: {
  title: string;
  range?: string;
  info?: React.ReactNode;
  footnote?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={`default-radius flex min-w-0 flex-col border border-gray-100 p-4 ${className}`}>
      <h3 className="mb-4 flex flex-wrap items-center gap-x-3 text-lg font-semibold text-gray-600">
        <span className="flex items-center gap-1">
          {title}
          {info && <InfoPopover title={title}>{info}</InfoPopover>}
        </span>
        {range && <span className="text-sm font-normal text-gray-400">{range}</span>}
      </h3>
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
      {footnote && <p className="mt-3 text-xs text-gray-500">{footnote}</p>}
    </section>
  );
}

/** Empty state: fills the card body at a chart's height, so an empty card never collapses or skews its row. */
export function NoData({ children = "No data yet" }: { children?: React.ReactNode }) {
  return (
    <div className="flex min-h-72 flex-1 items-center justify-center">
      <p className="text-center text-sm text-gray-400">{children}</p>
    </div>
  );
}
