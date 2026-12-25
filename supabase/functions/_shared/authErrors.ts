/** German messages for the error codes of the Supabase sign-in service. */
export function describeAuthError(code: string | undefined): string | undefined {
  switch (code) {
    case 'invalid_credentials':
      return 'E-Mail-Adresse oder Passwort stimmt nicht.'
    case 'over_email_send_rate_limit':
      return 'Es wurden gerade zu viele Mails angefordert. Versuch es später noch einmal.'
    case 'over_request_rate_limit':
      return 'Das waren zu viele Versuche. Warte ein paar Minuten und versuch es dann noch einmal.'
    case 'email_address_not_authorized':
      return 'An diese Adresse können noch keine Mails verschickt werden, weil der Mailversand des Vereins noch nicht eingerichtet ist.'
    case 'email_address_invalid':
    case 'validation_failed':
      return 'Diese E-Mail-Adresse ist ungültig. Prüfe die Schreibweise.'
    case 'otp_expired':
      return 'Der Link oder Code ist falsch, abgelaufen oder schon benutzt.'
    case 'weak_password':
      return 'Dieses Passwort ist zu leicht zu erraten oder zu kurz. Nimm mindestens 10 Zeichen.'
    case 'same_password':
      return 'Das ist schon dein Passwort. Wähle ein neues.'
    case 'session_not_found':
    case 'session_expired':
    case 'refresh_token_not_found':
      return 'Deine Anmeldung ist abgelaufen. Melde dich neu an.'
  }
}
