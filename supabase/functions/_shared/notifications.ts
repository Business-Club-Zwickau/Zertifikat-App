// Alle Benachrichtigungstexte, für die App und später auch für die E-Mails.

import { APP_NAME } from './club.ts'

export type NotificationKind = 'certificate_created' | 'certificate_issued' | 'certificate_cancelled'

export function describeNotification(kind: NotificationKind, number: number): { subject: string; text: string } {
  switch (kind) {
    case 'certificate_created':
      return {
        subject: `Dein Zertifikat Nr. ${number} ist erstellt`,
        text: `Dein Zertifikat Nr. ${number} ist erstellt und wartet auf die Unterschrift des Vorstands.`,
      }
    case 'certificate_issued':
      return {
        subject: `Dein Zertifikat Nr. ${number} ist da`,
        text: `Dein Zertifikat Nr. ${number} ist unterschrieben. Du kannst es jetzt in der ${APP_NAME} herunterladen.`,
      }
    case 'certificate_cancelled':
      return {
        subject: `Dein Zertifikat Nr. ${number} wurde storniert`,
        text: `Dein Zertifikat Nr. ${number} wurde storniert. Die Punkte dafür sind wieder auf deinem Punktestand.`,
      }
  }
}
