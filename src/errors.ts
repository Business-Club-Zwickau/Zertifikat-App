import { isAuthError } from '@supabase/supabase-js'

/** A mistake in a form, with a message for the user. */
export class InputError extends Error {}

const OFFLINE = 'Das hat nicht geklappt. Prüfe deine Internetverbindung und versuch es noch einmal.'

/** Without a connection browsers only report a text, each a different one. */
const isOffline = (message = '') => /failed to fetch|networkerror|load failed/i.test(message)

const unexpected = (code?: string, message?: string) =>
  isOffline(message)
    ? OFFLINE
    : `Das hat nicht geklappt. Das ist ein Fehler in der App, nicht bei dir. Gib bitte diese Meldung weiter: ${[code, message].filter(Boolean).join(' · ') || 'unbekannter Fehler'}`

/** Turns any error into a sentence the user can act on. */
export function describeError(error: unknown): string {
  if (error instanceof InputError) return error.message
  const { code, message } = error as { code?: string; message?: string }

  if (isAuthError(error)) {
    switch (code) {
      case 'over_email_send_rate_limit':
      case 'over_request_rate_limit':
        return 'Es wurden gerade zu viele Mails angefordert. Versuch es später noch einmal.'
      case 'email_address_not_authorized':
        return 'An diese Adresse können noch keine Mails verschickt werden, weil der Mailversand des Vereins noch nicht eingerichtet ist.'
      case 'email_address_invalid':
        return 'Diese E-Mail-Adresse ist ungültig. Prüfe die Schreibweise.'
      case 'otp_expired':
        return 'Der Code ist falsch oder abgelaufen.'
      default:
        return unexpected(code, message)
    }
  }

  switch (code) {
    case 'P0001': // raised by our own database functions, already in German
      return message ?? OFFLINE
    case '23505':
      return 'Diesen Eintrag gibt es schon.'
    case '23503':
      return 'Das geht nicht, weil noch andere Einträge daran hängen. Lösche zuerst diese.'
    case '23514':
      return 'Prüfe deine Eingaben, etwas davon ist nicht erlaubt.'
    case '42501':
      return 'Dafür brauchst du Admin-Rechte.'
    default:
      return unexpected(code, message)
  }
}
