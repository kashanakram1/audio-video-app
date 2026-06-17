// Create (or update) a Supabase Auth admin user + admin_users profile row.
// Uses the service-role key, so run it locally only.
//
//   node --env-file=.env.local scripts/create-admin.mjs <email> <password> [full_name] [admin|staff]
//
import { createClient } from '@supabase/supabase-js'

const [, , email, password, fullName = 'Admin', role = 'admin'] = process.argv
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!email || !password) {
  console.error('Usage: node --env-file=.env.local scripts/create-admin.mjs <email> <password> [full_name] [admin|staff]')
  process.exit(1)
}
if (!supabaseUrl || !serviceKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.')
  process.exit(1)
}

const admin = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } })

// Create the auth user (email pre-confirmed so they can log in immediately).
const { data: created, error: createErr } = await admin.auth.admin.createUser({
  email,
  password,
  email_confirm: true,
})

let userId = created?.user?.id
if (createErr) {
  if (!/already.*registered|exists/i.test(createErr.message)) {
    console.error('✗ Failed to create user:', createErr.message)
    process.exit(1)
  }
  // Already exists — find their id.
  const { data: list } = await admin.auth.admin.listUsers()
  userId = list?.users?.find((u) => u.email?.toLowerCase() === email.toLowerCase())?.id
  console.log('User already existed — updating profile only.')
}

if (!userId) {
  console.error('✗ Could not resolve user id.')
  process.exit(1)
}

const { error: profileErr } = await admin
  .from('admin_users')
  .upsert({ id: userId, full_name: fullName, role }, { onConflict: 'id' })

if (profileErr) {
  console.error('✗ Failed to upsert admin_users profile:', profileErr.message)
  process.exit(1)
}

console.log(`✓ Admin ready: ${email} (${role}) — id ${userId}`)
