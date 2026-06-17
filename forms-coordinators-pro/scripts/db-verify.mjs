// Verify the schema applied and the service-role key works.
//   node --env-file=.env.local scripts/db-verify.mjs
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}
const svc = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });

let ok = true;
for (const t of ["form_types", "form_submissions", "form_media", "admin_users"]) {
  const { count, error } = await svc.from(t).select("*", { count: "exact", head: true });
  if (error) {
    ok = false;
    console.log(`  ✗ ${t.padEnd(18)} ${error.message}`);
  } else {
    console.log(`  ✓ ${t.padEnd(18)} ${count} row(s)`);
  }
}

const { data: ft, error } = await svc.from("form_types").select("slug, name, is_active");
console.log("\nform_types seed:", error ? `ERROR ${error.message}` : JSON.stringify(ft));
if (error || !ft?.some((r) => r.slug === "submit-a-testimonial")) ok = false;

console.log(`\n${ok ? "✓ SCHEMA OK" : "✗ SCHEMA INCOMPLETE"}`);
process.exit(ok ? 0 : 1);
