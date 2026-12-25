import { describeAuthError } from '../_shared/authErrors.ts'

type Failure = { code?: string; message: string } | null

/** What the function needs from Supabase, so that it can be tested without it. */
export type InviteServices = {
  isAdmin: () => Promise<boolean>
  findActiveEmail: (memberId: string) => Promise<string | null>
  invite: (email: string) => Promise<Failure>
  /** For members who already have an account: a link for a new password. */
  sendReset: (email: string) => Promise<Failure>
}

export type InviteAnswer = { status: number; body: { sent?: 'invitation' | 'reset'; error?: string } }

export async function inviteMember(memberId: unknown, services: InviteServices): Promise<InviteAnswer> {
  const refuse = (status: number, error: string) => ({ status, body: { error } })
  if (!(await services.isAdmin())) return refuse(403, 'Nur der Vorstand kann Mitglieder einladen.')
  const email = typeof memberId === 'string' ? await services.findActiveEmail(memberId) : null
  if (!email) return refuse(404, 'Dieses Mitglied gibt es nicht, oder es ist deaktiviert oder ausgetreten.')

  let sent: 'invitation' | 'reset' = 'invitation'
  let failure = await services.invite(email)
  if (failure?.code === 'email_exists') {
    sent = 'reset'
    failure = await services.sendReset(email)
  }
  if (!failure) return { status: 200, body: { sent } }
  return refuse(
    502,
    describeAuthError(failure.code) ??
      `Die Mail konnte nicht verschickt werden (${[failure.code, failure.message].filter(Boolean).join(' · ')}).`,
  )
}
