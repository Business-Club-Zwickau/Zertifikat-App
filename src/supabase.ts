import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
if (!url || !key) {
  throw new Error('Supabase-Zugang fehlt: .env.example als .env kopieren und ausfüllen.')
}

// An expired or used link comes back with an error in the address.
// Read it before the client below cleans up the address.
export const linkFailed = new URLSearchParams(window.location.hash.slice(1)).has('error')

export const supabase = createClient(url, key, {
  auth: {
    // The link must also work in another browser than the one that asked for
    // it, e.g. the one built into a mail app. The default flow (PKCE) does not.
    flowType: 'implicit',
  },
})
