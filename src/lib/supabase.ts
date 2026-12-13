import { createClient } from '@supabase/supabase-js'

export function createSupabaseClient(url?: string, publishableKey?: string) {
  if (!url?.trim() || !publishableKey?.trim()) return null
  return createClient(url.trim(), publishableKey.trim())
}

export const supabase = createSupabaseClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
)
