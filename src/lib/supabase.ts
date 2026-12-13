import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'

export type TrackerClient = SupabaseClient<Database>

export function createSupabaseClient(url?: string, publishableKey?: string) {
  if (!url?.trim() || !publishableKey?.trim()) return null
  return createClient<Database>(url.trim(), publishableKey.trim(), {
    auth: { detectSessionInUrl: false, persistSession: true, autoRefreshToken: true },
  })
}

export const supabase = createSupabaseClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
)
