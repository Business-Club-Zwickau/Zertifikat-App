import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestDb, type TestDb } from './helpers'

type Person = { id: string; auth: string }
let t: TestDb
let admin: Person, editor: Person, anna: Person, ben: Person, event: string, draft: string

beforeAll(async () => {
  t = await createTestDb()
  admin = await t.addMember('admin')
  editor = await t.addMember('editor')
})
afterAll(() => t.db.close())

/** Starts some hours from now and lasts two hours. */
async function addEvent(startsIn: number, published = true) {
  const [row] = await t.runAs(
    admin.auth,
    `insert into events (title, point_key, starts_at, ends_at, checkin_from, checkin_until)
     select 'Abend', 'talk', s, s + interval '2 hours', s, s + interval '2 hours'
     from (select now() + $1 * interval '1 hour' as s) x returning id`,
    [startsIn],
  )
  if (published) await t.publish(row.id)
  return row.id as string
}
const rsvp = (person: Person, eventId: string, attending = true) =>
  t.runAs(person.auth, 'select set_rsvp($1, $2)', [eventId, attending])
const count = async (person: Person, eventId: string) =>
  (await t.runAs(person.auth, 'select rsvp_count(e.*) as n from events e where id = $1', [eventId]))[0]?.n

beforeEach(async () => {
  anna = await t.addMember()
  ben = await t.addMember()
  event = await addEvent(24)
  draft = await addEvent(48, false)
})

describe('Entwurf', () => {
  it('sehen nur Redaktion und Admins', async () => {
    for (const table of ['events', 'event_details']) {
      const key = table === 'events' ? 'id' : 'event_id'
      const seen = async (person: Person) =>
        (await t.runAs(person.auth, `select ${key} as id from ${table}`)).map((row) => row.id)
      expect(await seen(anna)).toContain(event)
      expect(await seen(anna)).not.toContain(draft)
      expect(await seen(editor)).toEqual(expect.arrayContaining([event, draft]))
      expect(await seen(admin)).toEqual(expect.arrayContaining([event, draft]))
      await expect(t.runAs(null, `select * from ${table}`)).rejects.toThrow('permission denied')
    }
  })

  it('nimmt weder Zusagen noch Check-ins an', async () => {
    await expect(rsvp(anna, draft)).rejects.toThrow('gibt es nicht')
    await expect(
      t.runAs(admin.auth, 'insert into attendances (member_id, event_id) values ($1, $2)', [anna.id, draft]),
    ).rejects.toThrow('Entwurf')
    const now = await addEvent(-1, false)
    expect((await t.runAs(admin.auth, 'select code from checkin_display($1)', [now]))[0].code).toBeNull()
    await t.publish(now)
    expect((await t.runAs(admin.auth, 'select code from checkin_display($1)', [now]))[0].code).toHaveLength(20)
  })
})

describe('Redaktion', () => {
  it('pflegt Texte und veröffentlicht', async () => {
    const changed = await t.runAs(
      editor.auth,
      `update event_details set summary = 'Neu', location = 'Aula', published = true where event_id = $1 returning event_id`,
      [draft],
    )
    expect(changed).toHaveLength(1)
    expect(await t.runAs(anna.auth, 'select summary from event_details where event_id = $1', [draft])).toEqual([
      { summary: 'Neu' },
    ])
  })

  it('ändert weder Titel, Art, Termin noch Check-in-Fenster', async () => {
    for (const change of [
      `title = 'x'`,
      `point_key = 'workshop'`,
      'starts_at = now()',
      `checkin_until = now() + interval '9 days'`,
    ]) {
      expect(
        await t.runAs(editor.auth, `update events set ${change} where id = $1 returning id`, [event]),
        change,
      ).toEqual([])
    }
    await expect(
      t.runAs(
        editor.auth,
        `insert into events (title, point_key, checkin_from, checkin_until) values ('x', 'talk', now(), now() + interval '1 hour')`,
      ),
    ).rejects.toThrow('row-level security')
    expect(await t.runAs(editor.auth, 'delete from events where id = $1 returning id', [event])).toEqual([])
    await expect(t.runAs(editor.auth, 'update event_details set event_id = $1', [draft])).rejects.toThrow(
      'permission denied',
    )
  })

  it('sieht keine Punkte, Zertifikate, Zusagen oder Mitglieder außer sich selbst', async () => {
    const semester = await t.addSemester()
    await t.addContribution(anna.id, semester, 'board')
    await t.addAttendances(anna.id, ...Array(3).fill('stock_exchange_license'))
    await t.runAs(admin.auth, 'select create_certificate($1)', [anna.id])
    await rsvp(anna, event)
    for (const table of ['attendances', 'contributions', 'certificates', 'notifications', 'rsvps']) {
      expect(await t.runAs(editor.auth, `select * from ${table}`), table).toEqual([])
    }
    expect(await t.runAs(editor.auth, 'select id from members')).toEqual([{ id: editor.id }])
    expect(await t.runAs(editor.auth, 'select member_id from member_balances')).toEqual([{ member_id: editor.id }])
    await expect(t.runAs(editor.auth, 'select create_certificate($1)', [anna.id])).rejects.toThrow('Nur der Vorstand')
    await expect(t.runAs(editor.auth, 'select * from checkin_display($1)', [event])).rejects.toThrow('Nur der Vorstand')
    await expect(
      t.runAs(editor.auth, `insert into members (name, email) values ('x', 'x@example.org')`),
    ).rejects.toThrow('row-level')
  })

  it('kann sich nicht selbst zum Admin machen', async () => {
    expect(await t.runAs(editor.auth, `update members set role = 'admin' returning id`)).toEqual([])
    expect(await t.runAs(anna.auth, `update members set role = 'editor' returning id`)).toEqual([])
  })
})

describe('Zusage', () => {
  it('Anzahl für alle, Namen nur für Admins', async () => {
    await rsvp(anna, event)
    await rsvp(anna, event)
    await rsvp(ben, event)
    for (const person of [anna, editor, admin]) expect(await count(person, event)).toBe(2)
    expect(await t.runAs(anna.auth, 'select member_id from rsvps')).toEqual([{ member_id: anna.id }])
    expect(await t.runAs(admin.auth, 'select * from rsvps where event_id = $1', [event])).toHaveLength(2)
    await expect(t.runAs(null, 'select * from rsvps')).rejects.toThrow('permission denied')
    await rsvp(anna, event, false)
    expect(await count(ben, event)).toBe(1)
  })

  it('nur für sich selbst, nur bis zum Beginn', async () => {
    await expect(
      t.runAs(anna.auth, 'insert into rsvps (event_id, member_id) values ($1, $2)', [event, ben.id]),
    ).rejects.toThrow('permission denied')
    const running = await addEvent(-1)
    await expect(rsvp(anna, running)).rejects.toThrow('schon begonnen')
    await expect(rsvp(anna, running, false)).rejects.toThrow('schon begonnen')
    await expect(t.runAs(null, 'select set_rsvp($1, true)', [event])).rejects.toThrow('permission denied')
  })

  it('gibt keine Punkte und verschwindet mit dem Mitglied', async () => {
    await rsvp(anna, event)
    expect(await t.balance(anna.id)).toMatchObject({ attendance_earned: 0 })
    await t.runAs(admin.auth, 'delete from members where id = $1', [anna.id])
    expect(await t.run('select * from rsvps where member_id = $1', [anna.id])).toEqual([])
  })

  it('danach lässt sich die Veranstaltung nicht mehr zurückziehen', async () => {
    const back = () => t.runAs(editor.auth, 'update event_details set published = false where event_id = $1', [event])
    await rsvp(anna, event)
    await expect(back()).rejects.toThrow('schon Zusagen')
    await rsvp(anna, event, false)
    await back()
    expect(await t.runAs(anna.auth, 'select * from events where id = $1', [event])).toEqual([])
  })
})

it('das Datum der Punkte folgt dem Beginn in deutscher Zeit', async () => {
  const [row] = await t.runAs(
    admin.auth,
    `insert into events (title, point_key, starts_at, ends_at, checkin_from, checkin_until)
     values ('Spät', 'talk', '2026-07-01 22:30+00', '2026-07-01 23:30+00', '2026-07-01 22:00+00', '2026-07-01 23:00+00')
     returning event_date::text`,
  )
  expect(row.event_date).toBe('2026-07-02')
})
