import { CLUB_NAME } from '../_shared/club.ts'
import { describeNotification, type NotificationKind } from '../_shared/notifications.ts'

export type PendingNotification = {
  id: string
  kind: NotificationKind
  certificate_number: number
  member: { name: string; email: string }
}

export type MailSettings = { apiKey: string; senderEmail: string; appUrl: string }

/** Sends one mail per notification through Brevo. A failed one stays pending. */
export async function sendNotifications(
  pending: PendingNotification[],
  settings: MailSettings,
  markSent: (id: string) => Promise<void>,
  request: typeof fetch = fetch,
) {
  let sent = 0
  let failed = 0
  for (const { id, kind, certificate_number, member } of pending) {
    const { subject, text } = describeNotification(kind, certificate_number)
    const response = await request('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': settings.apiKey, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender: { name: CLUB_NAME, email: settings.senderEmail },
        to: [{ email: member.email, name: member.name }],
        subject,
        textContent: `Hallo ${member.name},\n\n${text}\n\n${settings.appUrl}\n\n${CLUB_NAME}`,
      }),
    }).catch(() => null)
    if (response?.ok) {
      await markSent(id)
      sent += 1
    } else {
      failed += 1
    }
  }
  return { sent, failed }
}
