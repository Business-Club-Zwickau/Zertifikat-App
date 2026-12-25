// Löscht einmal täglich, was seine Frist erreicht hat: Zusagen, Event-Bilder,
// ausgetretene Mitglieder und alte Echtheitsnachweise. Die Fristen stehen in der
// Tabelle "retention_periods". Dateien lassen sich nur über die Speicher-
// Schnittstelle löschen, deshalb reicht die Datenbank allein nicht.
// Gestartet wird sie nachts von der Datenbank oder von einem Admin in der App.
// Hochladen: npx supabase functions deploy cleanup --use-api

import { createClient } from 'npm:@supabase/supabase-js@2'
import { calledByAdmin } from '../_shared/admin.ts'
import { cleanUp } from './clean.ts'

const HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: HEADERS })
  try {
    const url = Deno.env.get('SUPABASE_URL')!
    const supabase = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const call = async (name: string, args: Record<string, unknown> = {}) =>
      (await supabase.rpc(name, args).throwOnError()).data
    const remove = async (bucket: string, paths: string[]) => {
      if (paths.length === 0) return
      const { error } = await supabase.storage.from(bucket).remove(paths)
      if (error) throw error
    }

    const key = request.headers.get('x-cleanup-key')
    const allowed = key ? await call('cleanup_key_valid', { p_key: key }) : await calledByAdmin(supabase, request)
    if (!allowed) {
      return Response.json({ error: 'Nur der Vorstand kann das starten.' }, { status: 403, headers: HEADERS })
    }

    const { run = null } = await request.json().catch(() => ({}))
    const runId = await call('cleanup_begin', { p_run: run, p_function_url: `${url}/functions/v1/cleanup` })
    const { counts, errors } = await cleanUp({
      findDue: () => call('cleanup_due'),
      removeImage: (path) => remove('content', [path]),
      async removeScansOf(memberId) {
        const { data, error } = await supabase.storage.from('certificates').list(memberId, { limit: 1000 })
        if (error) throw error
        await remove(
          'certificates',
          data.map((file) => `${memberId}/${file.name}`),
        )
      },
      deleteImage: (id) => call('cleanup_image', { p_id: id }),
      deleteMember: (id) => call('cleanup_member', { p_id: id }),
      deleteRows: () => call('cleanup_rows'),
    })
    await call('cleanup_finish', { p_run: runId, p_counts: counts, p_errors: errors.join('\n') })
    return Response.json({ failed: errors.length }, { headers: HEADERS })
  } catch (error) {
    console.error(error)
    return Response.json(
      { error: 'Das Löschen ist an einem Fehler im Server gescheitert.' },
      { status: 500, headers: HEADERS },
    )
  }
})
