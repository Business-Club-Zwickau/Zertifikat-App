import { expect, it, vi } from 'vitest'
import { sendNotifications } from '../supabase/functions/send-emails/send.ts'

const settings = { apiKey: 'test', senderEmail: 'verein@example.org', appUrl: 'https://example.org/app/' }
const pending = ['a', 'b', 'c'].map((id, index) => ({
  id,
  kind: 'certificate_issued' as const,
  certificate_number: `2026-00${index + 1}`,
  member: { name: `Mitglied ${id}`, email: `${id}@example.org` },
}))

it('verschickt jede Mail an die richtige Person, Fehlschläge bleiben offen', async () => {
  const request = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(new Response('{}', { status: 201 }))
    .mockResolvedValueOnce(new Response('{}', { status: 500 }))
    .mockRejectedValueOnce(new Error('offline'))
  const markSent = vi.fn(async (_id: string) => {})

  expect(await sendNotifications(pending, settings, markSent, request)).toEqual({ sent: 1, failed: 2 })
  expect(markSent.mock.calls).toEqual([['a']])

  const body = JSON.parse(String(request.mock.calls[0][1]?.body))
  expect(body.to).toEqual([{ email: 'a@example.org', name: 'Mitglied a' }])
  expect(body.subject).toBe('Dein Zertifikat Nr. 2026-001 ist da')
  expect(body.textContent).toContain(settings.appUrl)
})
