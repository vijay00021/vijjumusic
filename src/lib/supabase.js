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
 * detectSessionInUrl is enabled so Supabase handles PASSWORD_RECOVERY hash tokens
 * and PKCE ?code= exchanges automatically.
 */
export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null
