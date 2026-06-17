import type { SubmissionStatus } from "@/lib/types";

const STYLES: Record<SubmissionStatus, string> = {
  pending: "bg-amber-100 text-amber-800 ring-amber-200",
  reviewed: "bg-sky-100 text-sky-800 ring-sky-200",
  published: "bg-emerald-100 text-emerald-800 ring-emerald-200",
  archived: "bg-zinc-100 text-zinc-600 ring-zinc-200",
};

export function StatusBadge({ status }: { status: SubmissionStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ring-inset ${STYLES[status]}`}
    >
      {status}
    </span>
  );
}
