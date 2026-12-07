import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() || ''
const supabaseAnonKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ||
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ||
  ''

const hasValidUrl = /^https:\/\/.+$/i.test(supabaseUrl)
const hasValidKey =
  supabaseAnonKey.length > 20 &&
  !supabaseAnonKey.includes('your-supabase-anon')

export const isSupabaseConfigured = hasValidUrl && hasValidKey

/**
 * Shared Supabase browser client.
 * Null until VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (or VITE_SUPABASE_PUBLISHABLE_KEY) are set.
 */
export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    })
  : null
