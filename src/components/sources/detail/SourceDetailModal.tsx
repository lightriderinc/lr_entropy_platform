"use client";

import ModalShell from "@/components/ui/ModalShell";
import { formatRelative } from "@/lib/dashboard/format";
import type { CatalogSource } from "@/lib/sources/filters";
import Link from "next/link";
import { MdArrowForward, MdWarningAmber } from "react-icons/md";
import { AccessBadge, SourceStatusBadge, SourceTagBadge } from "../SourceStatus";
import SourceFacts from "./SourceFacts";
import SourceIdentifiers from "./SourceIdentifiers";
import SourceQualityPanel from "./SourceQualityPanel";

const ACCESS_TEXT: Record<CatalogSource["access"], string> = {
  direct: "Selectable on Get Entropy, on its own or in a custom pool.",
  pools_only: "Feeds the shared pools. It can't be selected on its own.",
  coming_soon: "Not selectable yet. Coming soon.",
};

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2 default-radius bg-amber-50 px-3 py-2 text-sm text-amber-800">
      <MdWarningAmber className="mt-0.5 shrink-0" />
      <span>{children}</span>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-gray-100 pt-5">
      <h3 className="mb-3 text-sm font-semibold text-gray-700">{title}</h3>
      {children}
    </section>
  );
}

export default function SourceDetailModal({
  source: s,
  now,
  onClose,
}: {
  source: CatalogSource;
  now: number;
  onClose: () => void;
}) {
  const live = s.status !== "coming_soon";
  return (
    <ModalShell title={s.name} onClose={onClose} maxWidth="max-w-2xl">
      <div className="mt-3 flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <SourceTagBadge tag={s.tag} />
            <AccessBadge access={s.access} />
            <SourceStatusBadge status={s.status} />
          </div>
          <p className="text-sm text-gray-600">{s.description}</p>
          <p className="text-sm text-gray-500">{ACCESS_TEXT[s.access]}</p>
        </div>

        {s.pausedReason && <Notice>Paused itself: {s.pausedReason}</Notice>}
        {s.status === "not_reporting" && (
          <Notice>Last heartbeat {formatRelative(s.lastSeen, now)}. The collector may have stopped.</Notice>
        )}
        {s.status === "refill_pending" && <Notice>Its buffer is empty and being refilled.</Notice>}

        {live && (
          <>
            <Section title="Quality">
              <SourceQualityPanel source={s} />
            </Section>
            <Section title="Details">
              <SourceFacts source={s} now={now} />
            </Section>
          </>
        )}

        <Section title="Identifiers">
          <SourceIdentifiers source={s} />
        </Section>

        {s.access === "direct" && (
          <div className="flex justify-end">
            <Link
              href="/entropy"
              className="inline-flex items-center gap-2 default-radius bg-[var(--brand-primary)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--brand-primary-light)]"
            >
              Get entropy
              <MdArrowForward />
            </Link>
          </div>
        )}
      </div>
    </ModalShell>
  );
}
