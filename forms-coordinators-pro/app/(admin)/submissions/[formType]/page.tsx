import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { SUBMISSION_STATUSES, type SubmissionStatus, type SubmissionWithMedia } from "@/lib/types";
import { formatDuration } from "@/lib/media";

export const metadata: Metadata = { title: "Submissions" };
export const dynamic = "force-dynamic";

export default async function SubmissionsListPage({
  params,
  searchParams,
}: {
  params: Promise<{ formType: string }>;
  searchParams: Promise<{ status?: string }>;
}) {
  const { formType } = await params;
  const { status } = await searchParams;
  const supabase = await createSupabaseServerClient();

  const { data: ft } = await supabase
    .from("form_types")
    .select("id, slug, name")
    .eq("slug", formType)
    .maybeSingle();
  if (!ft) notFound();

  let query = supabase
    .from("form_submissions")
    .select("*, form_media(*)")
    .eq("form_type_id", ft.id)
    .order("created_at", { ascending: false });

  const activeStatus =
    status && (SUBMISSION_STATUSES as string[]).includes(status) ? (status as SubmissionStatus) : null;
  if (activeStatus) query = query.eq("status", activeStatus);

  const { data } = await query;
  const submissions = (data ?? []) as SubmissionWithMedia[];

  return (
    <div>
      <Link href="/dashboard" className="text-sm font-semibold text-navy-soft hover:text-brand">
        ← Dashboard
      </Link>
      <h1 className="mt-2 text-2xl font-bold text-navy">{ft.name}</h1>

      {/* Status filter */}
      <div className="mt-4 flex flex-wrap gap-2">
        <FilterLink slug={ft.slug} value={null} active={!activeStatus} label="All" />
        {SUBMISSION_STATUSES.map((s) => (
          <FilterLink key={s} slug={ft.slug} value={s} active={activeStatus === s} label={s} />
        ))}
      </div>

      {submissions.length === 0 ? (
        <p className="mt-8 rounded-card border border-line bg-white p-6 text-navy-soft">
          No submissions {activeStatus ? `with status “${activeStatus}”` : "yet"}.
        </p>
      ) : (
        <ul className="mt-6 space-y-3">
          {submissions.map((s) => {
            const media = s.form_media?.[0];
            return (
              <li key={s.id}>
                <Link
                  href={`/submissions/${ft.slug}/${s.id}`}
                  className="flex items-center justify-between gap-4 rounded-card border border-line bg-white p-4 shadow-sm transition-all hover:border-brand hover:shadow-md"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-navy">
                      {s.submitter_name || "Anonymous"}
                      {s.submitter_role ? (
                        <span className="font-normal text-navy-soft"> · {s.submitter_role}</span>
                      ) : null}
                    </p>
                    <p className="mt-0.5 text-sm text-navy-soft">
                      {new Date(s.created_at).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    {media && (
                      <span className="hidden items-center gap-1.5 rounded-full bg-cloud px-2.5 py-1 text-xs font-semibold text-navy sm:inline-flex">
                        {media.media_type === "video" ? "🎥" : "🎙️"} {media.media_type}
                        {media.duration_seconds ? ` · ${formatDuration(media.duration_seconds)}` : ""}
                      </span>
                    )}
                    <StatusBadge status={s.status} />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function FilterLink({
  slug,
  value,
  active,
  label,
}: {
  slug: string;
  value: SubmissionStatus | null;
  active: boolean;
  label: string;
}) {
  const href = value ? `/submissions/${slug}?status=${value}` : `/submissions/${slug}`;
  return (
    <Link
      href={href}
      className={`rounded-full px-3 py-1 text-sm font-semibold capitalize transition-colors ${
        active ? "bg-navy text-white" : "border border-line bg-white text-navy-soft hover:border-brand hover:text-brand"
      }`}
    >
      {label}
    </Link>
  );
}
