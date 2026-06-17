import { type NextRequest, NextResponse } from "next/server";
import { createSupabaseServiceClient } from "@/lib/supabase/service";
import { getObject, presignGet } from "@/lib/s3";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Streaming can run longer than the default; 60s is the Hobby ceiling (Pro: 300).
export const maxDuration = 60;

// Public media proxy. https://forms.coordinators.pro/media/{slug} is the ONLY
// media URL the team ever copies. We resolve the slug to its private S3 key with
// the service-role key (server-side), then stream the bytes back. The raw S3
// path is never revealed to the client.
//
// MEDIA_PROXY_MODE=redirect issues a 302 to a short-lived presigned GET instead
// (cheaper/faster, but the S3 URL becomes visible in network tools). Default is
// "stream" to honor the "never expose S3" requirement.
const MODE = process.env.MEDIA_PROXY_MODE === "redirect" ? "redirect" : "stream";

interface MediaRow {
  s3_key: string;
  mime_type: string;
}

async function resolveMedia(id: string): Promise<MediaRow | null> {
  const supabase = createSupabaseServiceClient();
  const { data, error } = await supabase
    .from("form_media")
    .select("s3_key, mime_type")
    .eq("public_media_id", id)
    .maybeSingle();
  if (error || !data) return null;
  return data as MediaRow;
}

export async function GET(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const media = await resolveMedia(id);
  if (!media) {
    return new NextResponse("Not found", { status: 404 });
  }

  if (MODE === "redirect") {
    const url = await presignGet(media.s3_key, 300);
    return NextResponse.redirect(url, 302);
  }

  const range = request.headers.get("range") ?? undefined;

  try {
    const obj = await getObject(media.s3_key, range);
    const body = obj.Body as unknown as { transformToWebStream(): ReadableStream } | undefined;
    if (!body) return new NextResponse("Not found", { status: 404 });

    const headers = new Headers();
    headers.set("Content-Type", media.mime_type || obj.ContentType || "application/octet-stream");
    headers.set("Accept-Ranges", "bytes");
    headers.set("Cache-Control", "public, max-age=3600");
    if (obj.ContentLength != null) headers.set("Content-Length", String(obj.ContentLength));
    if (obj.ETag) headers.set("ETag", obj.ETag);

    // 206 Partial Content when the client requested a byte range (video seeking).
    if (range && obj.ContentRange) {
      headers.set("Content-Range", obj.ContentRange);
      return new NextResponse(body.transformToWebStream(), { status: 206, headers });
    }

    return new NextResponse(body.transformToWebStream(), { status: 200, headers });
  } catch (err) {
    const name = (err as { name?: string })?.name;
    if (name === "NoSuchKey" || name === "NotFound") {
      return new NextResponse("Not found", { status: 404 });
    }
    console.error("media proxy error:", err);
    return new NextResponse("Error streaming media", { status: 500 });
  }
}

// HEAD lets players probe metadata without downloading the body.
export async function HEAD(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const media = await resolveMedia(id);
  if (!media) return new NextResponse(null, { status: 404 });

  try {
    const obj = await getObject(media.s3_key);
    const headers = new Headers();
    headers.set("Content-Type", media.mime_type || obj.ContentType || "application/octet-stream");
    headers.set("Accept-Ranges", "bytes");
    if (obj.ContentLength != null) headers.set("Content-Length", String(obj.ContentLength));
    return new NextResponse(null, { status: 200, headers });
  } catch {
    return new NextResponse(null, { status: 404 });
  }
}
