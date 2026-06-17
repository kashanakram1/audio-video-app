"use client";

import { useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { MediaCapture, type CapturedMedia } from "@/components/testimonial/MediaCapture";

interface Props {
  formTypeId: string;
  formSlug: string;
}

type Phase = "idle" | "submitting" | "done" | "error";

const PROMPTS = [
  "Introduce yourself — your name and what you do.",
  "Share your experience working with The Coordinators.",
  "How did we help? What changed for you?",
  "Would you recommend us? Why?",
];

function putToS3(url: string, blob: Blob, contentType: string, onProgress: (pct: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new Error(`Upload failed (HTTP ${xhr.status})`));
    xhr.onerror = () => reject(new Error("Network error during upload"));
    xhr.send(blob);
  });
}

export function TestimonialForm({ formTypeId, formSlug }: Props) {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [rating, setRating] = useState(0);
  const [agreed, setAgreed] = useState(false);
  const [media, setMedia] = useState<CapturedMedia | null>(null);

  const [phase, setPhase] = useState<Phase>("idle");
  const [stage, setStage] = useState("");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const submitting = phase === "submitting";
  const canSubmit =
    firstName.trim() !== "" &&
    lastName.trim() !== "" &&
    rating > 0 &&
    media != null &&
    agreed &&
    !submitting;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit || !media) return;

    setPhase("submitting");
    setError(null);
    const supabase = createSupabaseBrowserClient();

    // We generate the ids client-side: the anon role has INSERT but no SELECT,
    // so it can't read a DB-generated id back. Knowing the ids up front avoids
    // any read-back and lets us link submission -> media.
    const submissionId =
      typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
    const mediaId =
      typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}-m`;

    try {
      // 1) Create the submission (pending).
      setStage("Saving your details…");
      const { error: subErr } = await supabase.from("form_submissions").insert({
        id: submissionId,
        form_type_id: formTypeId,
        status: "pending",
        submitter_name: `${firstName.trim()} ${lastName.trim()}`,
        metadata: {
          rating,
          capture_method: media.captureMethod,
          agreed_to_terms: true,
        },
      });
      if (subErr) throw new Error(subErr.message);

      // 2) Get a presigned PUT URL (+ server-generated s3 key & public media id).
      setStage("Preparing upload…");
      const presignRes = await fetch("/api/upload-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          formSlug,
          mediaType: media.mediaType,
          contentType: media.mimeType,
          fileSize: media.sizeBytes,
        }),
      });
      if (!presignRes.ok) {
        const body = await presignRes.json().catch(() => ({}));
        throw new Error(body.error ?? "Could not prepare the upload.");
      }
      const { uploadUrl, s3Key, bucket, publicMediaId } = await presignRes.json();

      // 3) Upload the file directly to S3 (never through our server).
      setStage("Uploading your recording…");
      await putToS3(uploadUrl, media.blob, media.mimeType, setProgress);

      // 4) Record the media row, linked to the submission.
      setStage("Finishing up…");
      const { error: mediaErr } = await supabase.from("form_media").insert({
        id: mediaId,
        submission_id: submissionId,
        media_type: media.mediaType,
        s3_bucket: bucket,
        s3_key: s3Key,
        public_media_id: publicMediaId,
        mime_type: media.mimeType,
        duration_seconds: media.durationSeconds,
        file_size_bytes: media.sizeBytes,
      });
      if (mediaErr) throw new Error(mediaErr.message);

      setPhase("done");
    } catch (err) {
      setPhase("error");
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    }
  }

  if (phase === "done") {
    return (
      <div className="rounded-card border border-line bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-full bg-emerald-100 text-3xl">
          ✓
        </div>
        <h2 className="text-2xl font-bold text-navy">Thank you, {firstName}! 🎉</h2>
        <p className="mx-auto mt-3 max-w-md text-navy-soft">
          Your testimonial has been received. We really appreciate you taking the time — the team
          will review it shortly.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Share your story */}
      <section className="rounded-card border border-brand/30 bg-brand-light p-5">
        <h2 className="text-lg font-bold text-navy">Share your story</h2>
        <p className="mt-1 text-sm text-navy-soft">A few prompts to guide your recording:</p>
        <ol className="mt-3 space-y-2">
          {PROMPTS.map((p, i) => (
            <li key={i} className="flex gap-3 text-sm text-navy">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold text-white">
                {i + 1}
              </span>
              <span>{p}</span>
            </li>
          ))}
        </ol>
      </section>

      {/* Media widget */}
      <section>
        <label className="mb-2 block text-sm font-semibold text-navy">Your testimonial *</label>
        <MediaCapture onChange={setMedia} disabled={submitting} />
      </section>

      {/* Name */}
      <section className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="firstName" className="mb-1.5 block text-sm font-semibold text-navy">
            First Name *
          </label>
          <input
            id="firstName"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            disabled={submitting}
            required
            className="w-full rounded-lg border border-line bg-white px-3.5 py-2.5 text-navy outline-none transition-colors focus:border-brand focus-brand disabled:opacity-60"
            placeholder="Jane"
          />
        </div>
        <div>
          <label htmlFor="lastName" className="mb-1.5 block text-sm font-semibold text-navy">
            Last Name *
          </label>
          <input
            id="lastName"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            disabled={submitting}
            required
            className="w-full rounded-lg border border-line bg-white px-3.5 py-2.5 text-navy outline-none transition-colors focus:border-brand focus-brand disabled:opacity-60"
            placeholder="Doe"
          />
        </div>
      </section>

      {/* Rating */}
      <section>
        <label className="mb-1.5 block text-sm font-semibold text-navy">
          How would you rate your experience? From 1 to 5 *
        </label>
        <div className="flex items-center gap-2" role="radiogroup" aria-label="Rating from 1 to 5">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={rating === n}
              aria-label={`${n} star${n > 1 ? "s" : ""}`}
              disabled={submitting}
              onClick={() => setRating(n)}
              className={`grid h-11 w-11 place-items-center rounded-lg border text-xl transition-colors disabled:opacity-60 focus-brand ${
                n <= rating ? "border-brand bg-brand-light text-brand" : "border-line bg-white text-navy-soft hover:border-brand"
              }`}
            >
              {n <= rating ? "★" : "☆"}
            </button>
          ))}
          {rating > 0 && <span className="ml-2 text-sm font-semibold text-navy">{rating}/5</span>}
        </div>
      </section>

      {/* Consent */}
      <section>
        <label className="flex items-start gap-3 text-sm text-navy">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            disabled={submitting}
            className="mt-0.5 h-5 w-5 shrink-0 rounded border-line text-brand accent-[var(--color-brand)] focus-brand"
          />
          <span>
            I agree to the{" "}
            <a href="https://coordinators.pro/privacy" className="font-semibold text-brand underline">
              Privacy Policy
            </a>{" "}
            and{" "}
            <a href="https://coordinators.pro/terms" className="font-semibold text-brand underline">
              Terms &amp; Conditions
            </a>
            , and consent to The Coordinators using my testimonial. *
          </span>
        </label>
      </section>

      {/* Submit / progress / error */}
      {error && (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      )}

      {submitting && (
        <div className="rounded-lg border border-line bg-cloud px-4 py-3">
          <div className="mb-1.5 flex items-center justify-between text-sm font-medium text-navy">
            <span>{stage}</span>
            {progress > 0 && progress < 100 && <span>{progress}%</span>}
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-line">
            <div
              className="h-full rounded-full bg-brand transition-all"
              style={{ width: `${progress > 0 ? progress : 8}%` }}
            />
          </div>
        </div>
      )}

      <button
        type="submit"
        disabled={!canSubmit}
        className="w-full rounded-xl bg-brand px-6 py-3.5 text-base font-bold text-white shadow-sm transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-brand/40 focus-brand"
      >
        {submitting ? "Submitting…" : "Submit my testimonial"}
      </button>

      {!agreed && !submitting && (
        <p className="-mt-3 text-center text-xs text-navy-soft">
          Please agree to the Privacy Policy and Terms to submit.
        </p>
      )}
    </form>
  );
}
