import { createClient, type SupabaseClient } from "@supabase/supabase-js"

let warnedMissingConfig = false

export function isSupabaseServerLoggingEnabled(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SECRET_KEY?.trim(),
  )
}

export function getSupabaseAdmin(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const secret = process.env.SUPABASE_SECRET_KEY?.trim()
  if (!url || !secret) {
    if (!warnedMissingConfig) {
      warnedMissingConfig = true
      console.warn(
        "[chat] Supabase logging disabled: set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY.",
      )
    }
    return null
  }
  return createClient(url, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}