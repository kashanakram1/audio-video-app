import 'server-only'

// Service-role Supabase client — bypasses RLS. SERVER ONLY.
// Used by the /media/[id] proxy to resolve a public_media_id to its S3 key.
// Never import this into a client component.
import { createClient } from '@supabase/supabase-js'
import { serverEnv } from '@/lib/env'

export function createSupabaseServiceClient() {
  return createClient(serverEnv.supabaseUrl, serverEnv.supabaseServiceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}
