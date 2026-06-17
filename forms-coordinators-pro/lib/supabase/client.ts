'use client'

// Browser Supabase client using the ANON key. RLS restricts it to INSERT-only
// on form_submissions / form_media. Used by the public testimonial form.
import { createBrowserClient } from '@supabase/ssr'
import { publicEnv } from '@/lib/env'

export function createSupabaseBrowserClient() {
  return createBrowserClient(publicEnv.supabaseUrl, publicEnv.supabaseAnonKey)
}
