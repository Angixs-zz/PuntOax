import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
let client = null
if (supabaseUrl && supabasePublishableKey) {
  try { client = createClient(supabaseUrl, supabasePublishableKey) } catch { /* Public directory remains available. */ }
}
export const supabase = client
export const isSupabaseConfigured = Boolean(client)
export const hasConnectionSettings = Boolean(supabaseUrl || supabasePublishableKey)
