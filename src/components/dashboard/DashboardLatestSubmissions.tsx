import { requireLogtoUser } from "@/lib/auth/session";
import { listReceipts, type ReceiptRow } from "@/lib/draws/store";
import Link from "next/link";
import { FaDice } from "react-icons/fa6";
import { MdArrowForward } from "react-icons/md";
import { PiReceiptFill } from "react-icons/pi";
import DashboardLatestSubmissionsList from "./DashboardLatestSubmissionsList";

const LATEST_SUBMISSIONS_LIMIT = 3;

function Heading() {
  return (
    <div className="flex flex-row justify-between">
      <h2 className="text-xl font-semibold text-gray-600">
        Latest submissions
      </h2>
      <div className="mt-3 flex justify-end">
        <Link
          href="/receipts"
          className="text-sm font-medium text-gray-700 inline-flex items-center gap-2 hover:text-[var(--brand-primary)]"
        >
          View all receipts <MdArrowForward />
        </Link>
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="default-radius border border-dashed border-gray-200 bg-gray-50 p-8 text-center mt-5 text-sm text-gray-500">
      <div className="mb-2 flex items-center justify-center text-4xl text-gray-200">
        <PiReceiptFill />
      </div>
      <h3 className="text-lg font-semibold text-gray-700 mb-1">
        Submit your first entropy request
      </h3>
      <div className="mb-4">
        <span>Your latest submissions will appear here.</span>
      </div>
      <Link
        href="/entropy"
        className="inline-flex w-fit items-center gap-1.5 default-radius text-sm font-medium text-gray-700 transition-colors"
      >
        <FaDice className="text-xl text-gray-400" />
        <span className="brand-link flex flex-row inline-flex items-center gap-1">
          Get Entropy <MdArrowForward className="text-xs" />
        </span>
      </Link>
    </div>
  );
}

function RowSkeleton() {
  return (
    <div className="flex w-full items-end justify-between gap-4 default-radius border border-gray-100 bg-gray-100 p-3">
      <div className="min-w-0">
        <div className="h-3 w-24 rounded bg-gray-200" />
        <div className="mt-2 h-4 w-32 rounded bg-gray-200" />
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <div className="h-5 w-16 rounded bg-gray-200" />
        <div className="h-3 w-24 rounded bg-gray-200" />
      </div>
    </div>
  );
}

/** The signed-in user's three newest receipts, with a link to the full list. */
export default async function DashboardLatestSubmissions() {
  let rows: ReceiptRow[] | null = null;
  try {
    const user = await requireLogtoUser();
    ({ rows } = await listReceipts(user.sub, {
      limit: LATEST_SUBMISSIONS_LIMIT,
    }));
  } catch (err) {
    console.error("[dashboard] latest submissions failed:", err);
  }

  return (
    <section className="mb-12">
      <Heading />
      {rows === null ? (
        <p className="mt-5 text-sm text-red-500">
          Submissions could not be loaded right now.
        </p>
      ) : rows.length === 0 ? (
        <EmptyState />
      ) : (
        <DashboardLatestSubmissionsList rows={rows} />
      )}
    </section>
  );
}

export function DashboardLatestSubmissionsSkeleton() {
  return (
    <section className="mb-12">
      <Heading />
      <ul className="mt-5 flex flex-col gap-2 animate-pulse">
        {Array.from({ length: LATEST_SUBMISSIONS_LIMIT }).map((_, i) => (
          <li key={i}>
            <RowSkeleton />
          </li>
        ))}
      </ul>
    </section>
  );
}
