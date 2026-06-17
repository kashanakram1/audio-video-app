"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateSubmissionStatus } from "@/lib/actions/submissions";
import { STATUS_FLOW, type SubmissionStatus } from "@/lib/types";

export function StatusControl({
  submissionId,
  formSlug,
  current,
}: {
  submissionId: string;
  formSlug: string;
  current: SubmissionStatus;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function setStatus(status: SubmissionStatus) {
    if (status === current || pending) return;
    setError(null);
    startTransition(async () => {
      const res = await updateSubmissionStatus(submissionId, status, formSlug);
      if (!res.ok) {
        setError(res.error ?? "Failed to update status.");
        return;
      }
      router.refresh();
    });
  }

  return (
    <div>
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-navy-soft">
        Status
      </span>
      <div className="inline-flex flex-wrap gap-1 rounded-lg bg-cloud p-1">
        {STATUS_FLOW.map((s) => (
          <button
            key={s}
            type="button"
            disabled={pending}
            onClick={() => setStatus(s)}
            className={`rounded-md px-3 py-1.5 text-sm font-semibold capitalize transition-colors disabled:opacity-60 ${
              s === current ? "bg-brand text-white shadow-sm" : "text-navy-soft hover:text-navy"
            }`}
          >
            {s}
          </button>
        ))}
      </div>
      {error && <p className="mt-1.5 text-xs text-red-600">{error}</p>}
    </div>
  );
}
