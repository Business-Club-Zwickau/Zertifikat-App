import { readFileSync } from 'node:fs'
import { expect, it, vi } from 'vitest'
import { APP_NAME, CLUB_NAME } from '../supabase/functions/_shared/club'
import { inviteMember, type InviteServices } from '../supabase/functions/invite-member/invite'

const services = (changes: Partial<InviteServices> = {}) => ({
  isAdmin: vi.fn(async () => true),
  findActiveEmail: vi.fn(async () => 'neu@example.org'),
  invite: vi.fn(async () => null),
  sendReset: vi.fn(async () => null),
  ...changes,
})

it('nur Admins laden ein', async () => {
  const s = services({ isAdmin: async () => false })
  expect(await inviteMember('1', s)).toMatchObject({ status: 403 })
  expect(s.findActiveEmail).not.toHaveBeenCalled()
  expect(s.invite).not.toHaveBeenCalled()
})

it('unbekannte oder deaktivierte Mitglieder bekommen keine Mail', async () => {
  const s = services({ findActiveEmail: async () => null })
  expect(await inviteMember('1', s)).toMatchObject({ status: 404 })
  expect(await inviteMember(undefined, services())).toMatchObject({ status: 404 })
  expect(s.invite).not.toHaveBeenCalled()
})

it('neues Mitglied bekommt eine Einladung, ein vorhandenes einen Link für ein neues Passwort', async () => {
  const fresh = services()
  expect(await inviteMember('1', fresh)).toEqual({ status: 200, body: { sent: 'invitation' } })
  expect(fresh.sendReset).not.toHaveBeenCalled()
  const known = services({ invite: async () => ({ code: 'email_exists', message: '' }) })
  expect(await inviteMember('1', known)).toEqual({ status: 200, body: { sent: 'reset' } })
  expect(known.sendReset).toHaveBeenCalledWith('neu@example.org')
})

it('Fehler beim Versand werden erklärt', async () => {
  const limited = services({ invite: async () => ({ code: 'over_email_send_rate_limit', message: '' }) })
  expect((await inviteMember('1', limited)).body.error).toContain('zu viele Mails')
  const strange = services({ invite: async () => ({ code: 'xyz', message: 'kaputt' }) })
  expect((await inviteMember('1', strange)).body.error).toContain('xyz · kaputt')
})

it.each(['invite', 'recovery'])('Mailvorlage %s: richtiger Name, Link mit Zwischenschritt und Code', (type) => {
  const html = readFileSync(`supabase/templates/${type}.html`, 'utf8')
  expect(html).toContain(CLUB_NAME)
  expect(html).toContain(`App „${APP_NAME}“`)
  expect(html).toContain(`{{ .RedirectTo }}#token_hash={{ .TokenHash }}&type=${type}`)
  expect(html).toContain('{{ .Token }}')
  // This link would be used up by mail servers that open it in advance.
  expect(html).not.toContain('ConfirmationURL')
  if (type === 'invite') expect(html).toContain('{{ .RedirectTo }}#datenschutz')
})
