import 'server-only'

// Server Supabase client that carries the signed-in admin's session via cookies.
// Subject to RLS as the `authenticated` role (admins can SELECT/UPDATE).
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { serverEnv } from '@/lib/env'

export async function createSupabaseServerClient() {
  const cookieStore = await cookies()

  return createServerClient(serverEnv.supabaseUrl, serverEnv.supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
        } catch {
          // Called from a Server Component where cookies are read-only.
          // The proxy (middleware) refreshes the session cookie instead.
        }
      },
    },
  })
}
