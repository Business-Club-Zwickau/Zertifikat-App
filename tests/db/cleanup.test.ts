import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { cleanUp } from '../../supabase/functions/cleanup/clean.ts'
import { createTestDb, type TestDb } from './helpers'

// The real function against the real rules, only the storage service is simulated.

type Person = { id: string; auth: string }
let t: TestDb
let admin: Person, anna: Person, ben: Person
beforeAll(async () => {
  t = await createTestDb()
  admin = await t.addMember('admin')
})
afterAll(() => t.db.close())
beforeEach(async () => {
  anna = await t.addMember()
  ben = await t.addMember()
})

/** Like the key that only the function has. */
const asService = (sql: string, params: unknown[] = []) =>
  t.db.transaction(async (tx) => {
    await tx.exec('set local role service_role')
    return (await tx.query<Record<string, any>>(sql, params)).rows
  })
const removeFiles = (like: string) => t.run('delete from storage.objects where name like $1', [like])
const clean = (changes = {}) =>
  cleanUp({
    findDue: async () => (await asService('select cleanup_due() as due'))[0].due,
    removeImage: async (path) => void (await removeFiles(path)),
    removeScansOf: async (id) => void (await removeFiles(`${id}/%`)),
    deleteImage: async (id) => (await asService('select cleanup_image($1) as done', [id]))[0].done,
    deleteMember: async (id) => (await asService('select cleanup_member($1) as done', [id]))[0].done,
    deleteRows: async () => (await asService('select cleanup_rows() as counts'))[0].counts,
    ...changes,
  })
const NOTHING = { rsvps: 0, event_images: 0, members: 0, certificate_records: 0 }
const store = (path: string, bucket = 'content') =>
  t.run('insert into storage.objects (bucket_id, name) values ($1, $2)', [bucket, path])
const files = async (like: string) =>
  (await t.run('select name from storage.objects where name like $1', [like])).length

/** A published event that ended this long ago, e.g. "3 weeks". */
async function eventBefore(age: string) {
  const [{ id }] = await t.run(
    `insert into events (title, point_key, event_date, checkin_from, checkin_until, starts_at, ends_at)
     select 'Termin', 'talk', e::date, e - interval '2 hours', e, e - interval '2 hours', e
     from (select now() - $1::interval as e) x returning id`,
    [age],
  )
  await t.publish(id)
  return id as string
}
async function issuedCertificate(person: Person) {
  await t.addContribution(person.id, await t.addSemester(), 'board')
  await t.addContribution(person.id, await t.addSemester(), 'board')
  const [certificate] = await t.runAs(admin.auth, 'select * from create_certificate($1)', [person.id])
  const path = `${person.id}/${certificate.id}.pdf`
  await store(path, 'certificates')
  await t.runAs(admin.auth, 'select attach_certificate_scan($1, $2)', [certificate.id, path])
  return certificate
}
const leave = (person: Person, age: string) =>
  t.run(`update members set left_on = private.today() - $2::interval where id = $1`, [person.id, age])

describe('Fristen', () => {
  it('Zusagen verschwinden vor Ablauf von vier Wochen nach dem Event', async () => {
    const [old, recent] = [await eventBefore('26 days'), await eventBefore('23 days')]
    for (const event of [old, recent]) {
      await t.run('insert into rsvps (event_id, member_id) values ($1, $2), ($1, $3)', [event, anna.id, ben.id])
    }
    expect((await clean()).counts).toEqual({ ...NOTHING, rsvps: 2 })
    expect(await t.run('select distinct event_id from rsvps')).toEqual([{ event_id: recent }])
    expect(await clean()).toEqual({ counts: NOTHING, errors: [] })
    await t.run('delete from rsvps where true')
  })

  it('Event-Bilder verschwinden nach drei Jahren mit der Datei, Dokumente bleiben', async () => {
    const [old, recent] = [await eventBefore('3 years'), await eventBefore('2 years 11 months')]
    for (const event of [old, recent]) {
      for (const [kind, name] of [
        ['image', 'bild.jpg'],
        ['document', 'folien.pdf'],
      ]) {
        await store(`events/${event}/${name}`)
        await t.run(`insert into event_files (event_id, kind, title, path) values ($1, $2, 'x', $3)`, [
          event,
          kind,
          `events/${event}/${name}`,
        ])
      }
    }
    expect((await clean()).counts).toEqual({ ...NOTHING, event_images: 1 })
    expect(await t.run('select kind from event_files where event_id = $1', [old])).toEqual([{ kind: 'document' }])
    expect(await files(`events/${old}/%`)).toBe(1)
    expect(await files(`events/${recent}/%`)).toBe(2)
  })

  it('Ausgetretene verschwinden nach zwölf Monaten mit Punkten, Scans und Anmeldung', async () => {
    const { number } = await issuedCertificate(anna)
    await issuedCertificate(ben)
    await t.addAttendances(anna.id, 'talk')
    await leave(anna, '12 months')
    await leave(ben, '11 months')
    expect(await clean()).toEqual({ counts: { ...NOTHING, members: 1 }, errors: [] })
    for (const table of ['contributions', 'attendances', 'certificates', 'notifications', 'rsvps']) {
      expect(await t.run(`select * from ${table} where member_id = $1`, [anna.id]), table).toEqual([])
    }
    expect(await t.run('select * from members where id = $1', [anna.id])).toEqual([])
    expect(await t.run('select * from auth.users where id = $1', [anna.auth])).toEqual([])
    expect(await files(`${anna.id}/%`)).toBe(0)
    expect(await files(`${ben.id}/%`)).toBe(1)
    expect(await t.run('select id from members where id = $1', [ben.id])).toHaveLength(1)
    // The proof stays, that is what it is for.
    expect(await t.run('select number from certificate_records where number = $1', [number])).toHaveLength(1)
  })

  it('Echtheitsnachweise verschwinden nach genau fünf Jahren', async () => {
    await t.run(`insert into certificate_records (number, name, issued_on) values
      ('2020-001', 'Alt', private.today() - interval '5 years'),
      ('2020-002', 'Fast', private.today() - interval '5 years' + interval '2 days')`)
    expect((await clean()).counts).toEqual({ ...NOTHING, certificate_records: 1 })
    expect(await t.run(`select number from certificate_records where number like '2020%'`)).toEqual([
      { number: '2020-002' },
    ])
  })

  it('ohne Austrittsdatum wird nie ein Mitglied gelöscht', async () => {
    await t.run(`update members set created_at = '2000-01-01' where id = $1`, [anna.id])
    expect((await clean()).counts).toEqual(NOTHING)
  })
})

it('die Datenbank löscht auf Zuruf nichts, dessen Frist noch läuft', async () => {
  await leave(anna, '6 months')
  expect(await asService('select cleanup_member($1) as done', [anna.id])).toEqual([{ done: false }])
  expect(await asService('select cleanup_member($1) as done', [ben.id])).toEqual([{ done: false }])
})

it('lässt sich eine Datei nicht löschen, bleibt der Eintrag für die nächste Nacht', async () => {
  await issuedCertificate(anna)
  await leave(anna, '13 months')
  const { counts, errors } = await clean({ removeScansOf: async () => {} })
  expect(counts).toEqual(NOTHING)
  expect(errors).toEqual([expect.stringContaining('Zuerst müssen die unterschriebenen Zertifikate')])
  expect(errors[0]).not.toContain('Person')
  expect((await clean()).counts).toEqual({ ...NOTHING, members: 1 })
})

it('Admins sehen die Läufe, sonst niemand. Löschen kann nur die Funktion.', async () => {
  const [{ run }] = await asService(`select cleanup_begin(null, 'https://example.org/f') as run`)
  await asService(`select cleanup_finish($1, '{"rsvps": 3}', 'Ein Event-Bild: Fehler')`, [run])
  const RUNS = 'select rsvps, errors, finished_at is not null as finished from cleanup_runs'
  expect(await t.runAs(admin.auth, RUNS)).toEqual([{ rsvps: 3, errors: 'Ein Event-Bild: Fehler', finished: true }])
  const editor = await t.addMember('editor')
  for (const person of [anna, editor]) {
    expect(await t.runAs(person.auth, RUNS)).toEqual([])
    expect(await t.runAs(person.auth, 'select * from retention_periods')).toEqual([])
  }
  for (const person of [anna, admin]) {
    for (const call of [
      `cleanup_key_valid('x')`,
      `cleanup_begin(null, 'https://example.org')`,
      'cleanup_due()',
      'cleanup_rows()',
      `cleanup_image('${anna.id}')`,
      `cleanup_member('${anna.id}')`,
      `cleanup_finish('${run}', '{}', '')`,
      'private.start_cleanup()',
    ]) {
      await expect(t.runAs(person.auth, `select ${call}`), call).rejects.toThrow('permission denied')
    }
  }
})

it('ein Lauf in der Nacht, der nicht starten kann, hinterlässt einen Fehler', async () => {
  await t.run('delete from cleanup_runs where true')
  await t.run('update private.cleanup_access set function_url = null where only_row')
  await t.run('select private.start_cleanup()')
  expect(await t.run('select errors from cleanup_runs')).toEqual([
    { errors: expect.stringContaining('noch nicht eingerichtet') },
  ])
})
