// Lädt ein Mitglied ein. Nötig, weil die offene Registrierung gesperrt ist und
// nur der geheime Schlüssel neue Konten anlegen darf. Er bleibt bei Supabase.
// Hochladen: npx supabase functions deploy invite-member --use-api

import { createClient } from 'npm:@supabase/supabase-js@2'
import { calledByAdmin, stillThere } from '../_shared/admin.ts'
import { inviteMember } from './invite.ts'

const HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: HEADERS })
  try {
    const { member_id, redirect_to } = await request.json().catch(() => ({}))
    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
    // Supabase only accepts addresses from its own list here.
    const redirectTo = typeof redirect_to === 'string' ? redirect_to : undefined

    const { status, body } = await inviteMember(member_id, {
      isAdmin: () => calledByAdmin(supabase, request),
      async findActiveEmail(memberId) {
        const { data } = await supabase
          .from('members')
          .select('email')
          .eq('id', memberId)
          .eq('active', true)
          .or(stillThere())
          .maybeSingle()
        return data?.email ?? null
      },
      invite: async (email) => (await supabase.auth.admin.inviteUserByEmail(email, { redirectTo })).error,
      sendReset: async (email) => (await supabase.auth.resetPasswordForEmail(email, { redirectTo })).error,
    })
    return Response.json(body, { status, headers: HEADERS })
  } catch (error) {
    console.error(error)
    return Response.json(
      { error: 'Die Einladung ist an einem Fehler im Server gescheitert.' },
      { status: 500, headers: HEADERS },
    )
  }
})
