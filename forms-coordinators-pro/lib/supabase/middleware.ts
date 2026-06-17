import 'server-only'

// Session refresh + user lookup for proxy.ts (Next 16's renamed middleware).
// Returns the response (with refreshed auth cookies) and the current user.
import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { serverEnv } from '@/lib/env'

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request })

  const supabase = createServerClient(serverEnv.supabaseUrl, serverEnv.supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
      },
    },
  })

  // IMPORTANT: getUser() revalidates the token with Supabase Auth (not just
  // decoding the cookie), which is what makes this a safe gate.
  const {
    data: { user },
  } = await supabase.auth.getUser()

  return { response, user }
}
