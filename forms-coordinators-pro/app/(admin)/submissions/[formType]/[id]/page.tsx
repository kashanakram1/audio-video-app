import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { siteUrl } from "@/lib/env";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { CopyButton } from "@/components/ui/CopyButton";
import { StatusControl } from "@/components/admin/StatusControl";
import { ShowcasePanel } from "@/components/admin/ShowcasePanel";
import { formatBytes, formatDuration } from "@/lib/media";
import type { SubmissionWithMedia } from "@/lib/types";

export const metadata: Metadata = { title: "Submission" };
export const dynamic = "force-dynamic";

export default async function SubmissionDetailPage({
  params,
}: {
  params: Promise<{ formType: string; id: string }>;
}) {
  const { formType, id } = await params;
  const supabase = await createSupabaseServerClient();

  const { data: ft } = await supabase
    .from("form_types")
    .select("id, slug, name")
    .eq("slug", formType)
    .maybeSingle();
  if (!ft) notFound();

  const { data } = await supabase
    .from("form_submissions")
    .select("*, form_media(*)")
    .eq("id", id)
    .eq("form_type_id", ft.id)
    .maybeSingle();
  if (!data) notFound();

  const submission = data as SubmissionWithMedia;
  const media = submission.form_media ?? [];
  const base = siteUrl();
  const rating =
    typeof submission.metadata?.rating === "number" ? (submission.metadata.rating as number) : null;
  const name = submission.submitter_name || "Anonymous";

  return (
    <div>
      <Link
        href={`/submissions/${ft.slug}`}
        className="text-sm font-semibold text-navy-soft hover:text-brand"
      >
        ← {ft.name}
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy">{name}</h1>
          <p className="mt-1 text-sm text-navy-soft">
            Submitted {new Date(submission.created_at).toLocaleString()}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <StatusBadge status={submission.status} />
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        {/* Left: media + transcript */}
        <div className="space-y-6">
          {media.length === 0 ? (
            <div className="rounded-card border border-line bg-white p-6 text-navy-soft shadow-sm">
              No media was attached to this submission.
            </div>
          ) : (
            media.map((m) => {
              const proxyPath = `/media/${m.public_media_id}`;
              return (
                <div key={m.id} className="rounded-card border border-line bg-white p-4 shadow-sm">
                  {m.media_type === "video" ? (
                    <video
                      src={proxyPath}
                      controls
                      playsInline
                      className="aspect-video w-full rounded-xl bg-navy"
                    />
                  ) : (
                    <div className="rounded-xl bg-cloud p-4">
                      <audio src={proxyPath} controls className="w-full" />
                    </div>
                  )}
                  <p className="mt-3 text-xs text-navy-soft">
                    {m.media_type} · {m.mime_type} · {formatBytes(m.file_size_bytes)}
                    {m.duration_seconds ? ` · ${formatDuration(m.duration_seconds)}` : ""}
                  </p>
                </div>
              );
            })
          )}

          {submission.text_content && (
            <div className="rounded-card border border-line bg-white p-5 shadow-sm">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-bold uppercase tracking-wide text-navy-soft">
                  Written content
                </h3>
                <CopyButton value={submission.text_content} label="Copy text" />
              </div>
              <p className="whitespace-pre-wrap text-navy">{submission.text_content}</p>
            </div>
          )}
        </div>

        {/* Right: status, showcase, details */}
        <div className="space-y-6">
          <div className="rounded-card border border-line bg-white p-5 shadow-sm">
            <StatusControl submissionId={submission.id} formSlug={ft.slug} current={submission.status} />
          </div>

          {media.map((m) => (
            <ShowcasePanel
              key={m.id}
              showcaseUrl={`${base}/media/${m.public_media_id}`}
              mediaType={m.media_type}
            />
          ))}

          {/* Details with copy buttons */}
          <div className="rounded-card border border-line bg-white p-5 shadow-sm">
            <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-navy-soft">Details</h3>
            <dl className="space-y-3 text-sm">
              <DetailRow label="Name" value={name} copyable />
              {submission.submitter_role && (
                <DetailRow label="Role" value={submission.submitter_role} copyable />
              )}
              {submission.submitter_email && (
                <DetailRow label="Email" value={submission.submitter_email} copyable />
              )}
              {rating != null && <DetailRow label="Rating" value={`${rating} / 5`} />}
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}

function DetailRow({
  label,
  value,
  copyable,
}: {
  label: string;
  value: string;
  copyable?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <dt className="text-xs font-semibold uppercase tracking-wide text-navy-soft">{label}</dt>
        <dd className="truncate font-medium text-navy">{value}</dd>
      </div>
      {copyable && <CopyButton value={value} label="Copy" variant="ghost" />}
    </div>
  );
}
