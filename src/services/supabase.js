// @ts-check
import { createClient } from '@supabase/supabase-js'

// Public connection settings (safe in front-end code: Row Level Security on the
// database decides what each visitor may read or change). Set them in
// .env.local for local development and in Vercel's Environment Variables for
// deployments. NEVER put the secret / service_role key here.
const url = import.meta.env.VITE_SUPABASE_URL
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const isSupabaseConfigured = Boolean(url && publishableKey)

export const supabase =
  url && publishableKey
    ? createClient(url, publishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        // Owner chose "sign out when the browser closes": keep the session in
        // sessionStorage (cleared when the tab/browser closes) instead of localStorage.
        storage: typeof window !== 'undefined' ? window.sessionStorage : undefined,
      },
    })
  : null

/** The Supabase client, or a clear error if the connection settings are missing. */
export function db() {
  if (!supabase) throw new Error("The site isn't connected to its database (Supabase settings are missing).")
  return supabase
}
