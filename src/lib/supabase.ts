import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'

export function createSupabaseClient(url?: string, publishableKey?: string) {
  if (!url?.trim() || !publishableKey?.trim()) return null
  return createClient<Database>(url.trim(), publishableKey.trim())
}

export const supabase = createSupabaseClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
)
