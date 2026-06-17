// End-to-end test of the real submission + media pipeline.
//   node --env-file=.env.local scripts/e2e-test.mjs [baseUrl]
//
// For video AND audio it runs the exact flow the browser uses:
//   POST /api/upload-url -> presigned PUT -> upload to S3 -> anon INSERT
//   form_submissions + form_media -> GET /media/[id] (stream) + Range request.
// (record vs upload differ only in how the browser obtains the Blob; the
//  upload+DB+proxy path tested here is identical for all four.)
import { createClient } from "@supabase/supabase-js";

const BASE = process.argv[2] || "http://localhost:3123";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const svcKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const FORM_SLUG = "submit-a-testimonial";

const svc = createClient(url, svcKey, { auth: { persistSession: false } });
const anon = createClient(url, anonKey, { auth: { persistSession: false } });

let passed = 0,
  failed = 0;
function check(name, cond, detail = "") {
  if (cond) {
    passed++;
    console.log(`  ✓ ${name}`);
  } else {
    failed++;
    console.log(`  ✗ ${name} ${detail}`);
  }
}

const { data: ft } = await svc.from("form_types").select("id, slug").eq("slug", FORM_SLUG).single();
if (!ft) {
  console.error("No form type found — run the migration first.");
  process.exit(1);
}

async function runPath(mediaType, mime) {
  console.log(`\n— ${mediaType.toUpperCase()} path (${mime}) —`);
  // Distinct test payload so we can byte-compare what comes back through the proxy.
  const bytes = Buffer.alloc(4096);
  for (let i = 0; i < bytes.length; i++) bytes[i] = (i * 31 + mediaType.length) % 256;

  // 1) presign
  const pres = await fetch(`${BASE}/api/upload-url`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ formSlug: FORM_SLUG, mediaType, contentType: mime, fileSize: bytes.length }),
  });
  check("POST /api/upload-url -> 200", pres.status === 200, `(got ${pres.status})`);
  const { uploadUrl, s3Key, bucket, publicMediaId } = await pres.json();
  check("presign returns publicMediaId + s3Key", !!publicMediaId && !!s3Key);
  check("presigned URL points at S3 (private)", /amazonaws\.com/.test(uploadUrl || ""));

  // 2) upload directly to S3
  const put = await fetch(uploadUrl, { method: "PUT", headers: { "Content-Type": mime }, body: bytes });
  check("direct S3 PUT -> 200", put.status === 200, `(got ${put.status})`);

  // 3) anon inserts (the browser flow). Anon has INSERT but no SELECT.
  const submissionId = crypto.randomUUID();
  const { error: subErr } = await anon.from("form_submissions").insert({
    id: submissionId,
    form_type_id: ft.id,
    status: "pending",
    submitter_name: `E2E Tester (${mediaType})`,
    metadata: { rating: 5, capture_method: "upload", agreed_to_terms: true },
  });
  check("anon INSERT form_submissions", !subErr, subErr ? `(${subErr.message})` : "");

  const { error: medErr } = await anon.from("form_media").insert({
    id: crypto.randomUUID(),
    submission_id: submissionId,
    media_type: mediaType,
    s3_bucket: bucket,
    s3_key: s3Key,
    public_media_id: publicMediaId,
    mime_type: mime,
    file_size_bytes: bytes.length,
  });
  check("anon INSERT form_media", !medErr, medErr ? `(${medErr.message})` : "");

  // 4) media proxy — full stream, must NOT redirect and must NOT expose S3
  const m = await fetch(`${BASE}/media/${publicMediaId}`, { redirect: "manual" });
  check("GET /media/[id] -> 200 (streamed, not redirected)", m.status === 200, `(got ${m.status})`);
  check("no Location header (S3 not exposed via redirect)", !m.headers.get("location"));
  check("Content-Type matches", m.headers.get("content-type") === mime, `(${m.headers.get("content-type")})`);
  check("Accept-Ranges: bytes present", m.headers.get("accept-ranges") === "bytes");
  const back = Buffer.from(await m.arrayBuffer());
  check("streamed bytes match uploaded bytes", back.length === bytes.length && back.equals(bytes), `(got ${back.length}b)`);

  // 5) Range request -> 206
  const r = await fetch(`${BASE}/media/${publicMediaId}`, { headers: { Range: "bytes=0-9" } });
  check("Range request -> 206 Partial Content", r.status === 206, `(got ${r.status})`);
  check("Content-Range present", !!r.headers.get("content-range"));

  // 6) admin can read it back
  const { data: adminView } = await svc
    .from("form_submissions")
    .select("id, submitter_name, status, form_media(public_media_id)")
    .eq("id", submissionId)
    .single();
  check("admin (service) sees the submission + media", !!adminView && adminView.form_media?.length === 1);

  return { publicMediaId, submissionId, showcase: `${process.env.NEXT_PUBLIC_SITE_URL}/media/${publicMediaId}` };
}

const results = [];
results.push(await runPath("video", "video/webm"));
results.push(await runPath("audio", "audio/webm"));

// Security: anon must NOT be able to SELECT submissions.
console.log("\n— Security checks —");
const { data: leak, error: selErr } = await anon.from("form_submissions").select("*").limit(1);
check("anon SELECT form_submissions is blocked", !!selErr || (Array.isArray(leak) && leak.length === 0), selErr ? `(blocked: ${selErr.message})` : `(returned ${leak?.length} rows!)`);

// Missing media slug -> 404
const nf = await fetch(`${BASE}/media/does-not-exist-xyz`);
check("GET /media/<unknown> -> 404", nf.status === 404, `(got ${nf.status})`);

console.log(`\n========== E2E: ${passed} passed, ${failed} failed ==========`);
console.log("Showcase URLs the team would copy:");
for (const r of results) console.log("  " + r.showcase);
process.exit(failed === 0 ? 0 : 1);
