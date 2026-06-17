import type { MediaType } from "@/lib/types";
import { CopyButton } from "@/components/ui/CopyButton";

// The exact embed snippet the team pastes into the coordinators.pro testimonial
// section. Only the /media/{slug} URL appears — never an S3 path.
export function ShowcasePanel({
  showcaseUrl,
  mediaType,
}: {
  showcaseUrl: string;
  mediaType: MediaType;
}) {
  const embed =
    mediaType === "video"
      ? `<video src="${showcaseUrl}" controls playsinline width="100%"></video>`
      : `<audio src="${showcaseUrl}" controls></audio>`;

  return (
    <div className="rounded-card border border-line bg-white p-5 shadow-sm">
      <h3 className="text-sm font-bold uppercase tracking-wide text-navy-soft">Showcase</h3>

      <div className="mt-3">
        <label className="mb-1.5 block text-xs font-semibold text-navy-soft">Showcase URL</label>
        <div className="flex items-center gap-2">
          <code className="flex-1 truncate rounded-lg bg-cloud px-3 py-2 text-sm text-navy">
            {showcaseUrl}
          </code>
          <CopyButton value={showcaseUrl} label="Copy URL" variant="solid" />
        </div>
      </div>

      <div className="mt-4">
        <label className="mb-1.5 block text-xs font-semibold text-navy-soft">Embed snippet</label>
        <div className="flex items-start gap-2">
          <code className="flex-1 overflow-x-auto whitespace-pre rounded-lg bg-navy px-3 py-2 text-xs text-white">
            {embed}
          </code>
          <CopyButton value={embed} label="Copy embed" variant="outline" />
        </div>
      </div>

      <p className="mt-3 text-xs text-navy-soft">
        Paste into the coordinators.pro testimonial section. The raw S3 file is never exposed.
      </p>
    </div>
  );
}
