import { createClient } from '@supabase/supabase-js'
import { sessionStore } from '../account/session'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
if (!url || !key) {
  throw new Error('Supabase-Zugang fehlt: .env.example als .env kopieren und ausfüllen.')
}

// What a link from a mail brought along. Read it before the client below
// cleans up the address.
const fragment = new URLSearchParams(window.location.hash.slice(1))
const linkType = fragment.get('type')
const tokenHash = fragment.get('token_hash')

/** An expired or used link comes back with an error. */
export const linkFailed = fragment.has('error')

/** The standard mail of Supabase signs in at once; a new password is still due. */
export const cameForPassword = fragment.has('access_token') && (linkType === 'recovery' || linkType === 'invite')

export type MailLink = { token_hash: string; type: 'recovery' | 'invite' }

/** Our own mails: redeemed only by a click, because mail servers open links too. */
export const mailLink: MailLink | undefined =
  tokenHash && (linkType === 'recovery' || linkType === 'invite')
    ? { token_hash: tokenHash, type: linkType }
    : undefined

export const supabase = createClient(url, key, {
  auth: {
    // The link must also work in another browser than the one that asked for
    // it, e.g. the one built into a mail app. The default flow (PKCE) does not.
    flowType: 'implicit',
    storage: sessionStore,
  },
})

/** Where links in mails lead: this app, including a scanned check-in. */
export const appAddress = () => window.location.origin + window.location.pathname + window.location.search
