// Delete a Supabase Auth user by email (admin_users profile cascades).
//   node --env-file=.env.local scripts/delete-admin.mjs <email>
import { createClient } from "@supabase/supabase-js";

const [, , email] = process.argv;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!email) {
  console.error("Usage: node --env-file=.env.local scripts/delete-admin.mjs <email>");
  process.exit(1);
}
const admin = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });

const { data: list, error: listErr } = await admin.auth.admin.listUsers();
if (listErr) {
  console.error("Could not list users:", listErr.message);
  process.exit(1);
}
const user = list?.users?.find((u) => u.email?.toLowerCase() === email.toLowerCase());
if (!user) {
  console.log(`No user with email ${email} — nothing to delete.`);
  process.exit(0);
}
const { error } = await admin.auth.admin.deleteUser(user.id);
if (error) {
  console.error("Delete failed:", error.message);
  process.exit(1);
}
console.log(`✓ Deleted ${email} (id ${user.id}) — admin_users profile cascaded.`);
