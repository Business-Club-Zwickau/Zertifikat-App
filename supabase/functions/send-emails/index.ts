// E-Mail-Versand über Brevo. VORBEREITET, ABER NOCH NICHT EINGESCHALTET.
//
// Einschalten:
// 1. Brevo-Konto des Vereins anlegen, Absenderadresse bestätigen, API-Schlüssel erstellen.
// 2. Geheimnisse in Supabase hinterlegen (nie im Repository):
//    npx supabase secrets set BREVO_API_KEY=... MAIL_SENDER=... APP_URL=... CRON_SECRET=...
// 3. Funktion hochladen: npx supabase functions deploy send-emails --no-verify-jwt
// 4. Regelmäßig aufrufen (z. B. alle 15 Minuten), mit dem Kopf "x-cron-secret: <CRON_SECRET>".
//
// Ältere Benachrichtigungen werden beim Einschalten nicht nachträglich verschickt.

import { createClient } from 'npm:@supabase/supabase-js@2'
import { sendNotifications, type PendingNotification } from './send.ts'

const MAX_AGE_HOURS = 48

function setting(name: string) {
  const value = Deno.env.get(name)
  if (!value) throw new Error(`${name} fehlt`)
  return value
}

Deno.serve(async (request) => {
  if (request.headers.get('x-cron-secret') !== setting('CRON_SECRET')) {
    return new Response('Nicht erlaubt', { status: 401 })
  }

  const supabase = createClient(setting('SUPABASE_URL'), setting('SUPABASE_SERVICE_ROLE_KEY'))
  const since = new Date(Date.now() - MAX_AGE_HOURS * 60 * 60 * 1000).toISOString()
  const { data } = await supabase
    .from('notifications')
    .select('id, kind, certificate_number, member:members!inner(name, email)')
    .is('emailed_at', null)
    .gte('created_at', since)
    .eq('member.active', true)
    .order('created_at')
    .limit(50)
    .throwOnError()

  const result = await sendNotifications(
    data as unknown as PendingNotification[],
    { apiKey: setting('BREVO_API_KEY'), senderEmail: setting('MAIL_SENDER'), appUrl: setting('APP_URL') },
    async (id) => {
      await supabase.from('notifications').update({ emailed_at: new Date().toISOString() }).eq('id', id).throwOnError()
    },
  )
  return Response.json(result, { status: result.failed > 0 ? 502 : 200 })
})
