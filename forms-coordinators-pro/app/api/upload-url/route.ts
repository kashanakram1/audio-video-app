import { NextResponse, type NextRequest } from "next/server";
import { customAlphabet } from "nanoid";
import { z } from "zod";
import { presignPut, bucket } from "@/lib/s3";
import { buildMediaKey, mimeToExt, isAllowedMime, maxBytesFor } from "@/lib/media";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// URL-safe, unambiguous slug for public_media_id (used in /media/[id]).
const slugId = customAlphabet("23456789abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ", 12);

const Body = z.object({
  formSlug: z
    .string()
    .min(1)
    .regex(/^[a-z0-9-]+$/, "invalid form slug"),
  mediaType: z.enum(["video", "audio"]),
  contentType: z.string().min(3).max(120),
  fileSize: z.number().int().positive(),
});

export async function POST(request: NextRequest) {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = Body.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request", details: parsed.error.flatten() },
      { status: 400 },
    );
  }
  const { formSlug, mediaType, contentType, fileSize } = parsed.data;

  if (!isAllowedMime(mediaType, contentType)) {
    return NextResponse.json(
      { error: `Content-Type "${contentType}" is not allowed for ${mediaType}.` },
      { status: 400 },
    );
  }

  const max = maxBytesFor(mediaType);
  if (fileSize > max) {
    return NextResponse.json(
      { error: `File too large. Max for ${mediaType} is ${Math.round(max / 1024 / 1024)} MB.` },
      { status: 413 },
    );
  }

  const publicMediaId = slugId();
  const s3Key = buildMediaKey(formSlug, publicMediaId, mimeToExt(contentType));

  let uploadUrl: string;
  try {
    uploadUrl = await presignPut(s3Key, contentType);
  } catch (err) {
    console.error("presignPut failed:", err);
    return NextResponse.json({ error: "Could not create upload URL." }, { status: 500 });
  }

  // The browser PUTs the file to uploadUrl, then inserts a form_media row with
  // these values. s3Key/bucket are private references; only publicMediaId is
  // ever exposed publicly (via /media/[publicMediaId]).
  return NextResponse.json({ uploadUrl, s3Key, bucket: bucket(), publicMediaId });
}
