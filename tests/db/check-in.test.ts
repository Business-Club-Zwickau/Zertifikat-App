import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'
import { createTestDb, type TestDb } from './helpers'

let t: TestDb
type Person = { id: string; auth: string }
let admin: Person, anna: Person, event: string

beforeAll(async () => {
  t = await createTestDb()
  admin = await t.addMember('admin')
})
afterAll(() => t.db.close())

/** Event whose window is given in minutes from now. */
async function addOpenEvent(from = -10, until = 60) {
  const [row] = await t.run(
    `insert into events (title, point_key, event_date, checkin_from, checkin_until)
     values ('Vortrag', 'talk', current_date, now() + $1 * interval '1 minute', now() + $2 * interval '1 minute')
     returning id`,
    [from, until],
  )
  await t.publish(row.id)
  return row.id as string
}
/** Scans the code as it was some periods ago, in one statement with fixed time. */
const scan = async (eventId: string, periodsAgo = 0) =>
  (
    await t.run(
      'select scan_checkin_code(private.checkin_code($1, private.checkin_period() - $2::integer)) as ticket',
      [eventId, periodsAgo],
    )
  )[0].ticket as string
const checkIn = async (person: Person, ticket: string) =>
  (await t.runAs(person.auth, 'select * from check_in($1)', [ticket]))[0]

beforeEach(async () => {
  anna = await t.addMember()
  event = await addOpenEvent()
})

it('Scan vor der Anmeldung, danach Check-in mit Punkten', async () => {
  const [{ code }] = await t.runAs(admin.auth, 'select code from checkin_display($1)', [event])
  const [{ ticket }] = await t.runAs(null, 'select scan_checkin_code($1) as ticket', [code])
  expect(await checkIn(anna, ticket)).toEqual({
    event_id: event,
    title: 'Vortrag',
    points: 3,
    already_checked_in: false,
  })
  expect((await t.balance(anna.id)).attendance_available).toBe(3)
  expect(await t.runAs(admin.auth, 'select checkins from checkin_display($1)', [event])).toEqual([{ checkins: 1 }])
})

it('zweiter Check-in bringt keine weiteren Punkte', async () => {
  const ticket = await scan(event)
  await checkIn(anna, ticket)
  expect(await checkIn(anna, ticket)).toMatchObject({ already_checked_in: true })
  expect(await checkIn(anna, await scan(event))).toMatchObject({ already_checked_in: true })
  expect((await t.balance(anna.id)).attendance_available).toBe(3)
})

it('Code wechselt; nur der aktuelle und der vorige gelten', async () => {
  const codes = await t.run('select distinct private.checkin_code($1, n) from generate_series(1, 20) n', [event])
  expect(codes).toHaveLength(20)
  await scan(event, 1)
  await expect(scan(event, 2)).rejects.toThrow('nicht mehr gültig')
  await expect(scan(event, -1)).rejects.toThrow('nicht mehr gültig')
  await expect(t.runAs(null, `select scan_checkin_code('geraten')`)).rejects.toThrow('nicht mehr gültig')
  await expect(t.runAs(null, 'select scan_checkin_code(null)')).rejects.toThrow('nicht mehr gültig')
})

it('außerhalb des Fensters gibt es weder Code noch Scan', async () => {
  for (const closed of [await addOpenEvent(5, 60), await addOpenEvent(-60, -5)]) {
    expect(await t.runAs(admin.auth, 'select code from checkin_display($1)', [closed])).toEqual([{ code: null }])
    await expect(scan(closed)).rejects.toThrow('nicht mehr gültig')
  }
})

it('ein Scan gilt 15 Minuten, auch wenn das Fenster inzwischen zu ist', async () => {
  const ticket = await scan(event)
  await t.run(`update events set checkin_until = now() - interval '1 second' where id = $1`, [event])
  await checkIn(anna, ticket)

  const late = await scan(await addOpenEvent())
  await t.run(
    `update private.checkin_tickets set expires_at = expires_at - interval '15 minutes 1 second' where id = $1`,
    [late],
  )
  await expect(checkIn(anna, late)).rejects.toThrow('Scan ist abgelaufen')
})

it('ein benutzter Scan lässt sich nicht weitergeben', async () => {
  const ticket = await scan(event)
  await checkIn(anna, ticket)
  await expect(checkIn(await t.addMember(), ticket)).rejects.toThrow('schon benutzt')
})

it('Deaktivierte und Unbekannte können nicht einchecken', async () => {
  await t.run('update members set active = false where id = $1', [anna.id])
  const ticket = await scan(event)
  await expect(checkIn(anna, ticket)).rejects.toThrow('nicht aktiv')
  await expect(checkIn({ id: '', auth: crypto.randomUUID() }, ticket)).rejects.toThrow('nicht aktiv')
  await expect(t.runAs(null, 'select * from check_in($1)', [ticket])).rejects.toThrow('permission denied')
})

it('Mitglieder kommen nicht an Codes, Geheimnisse und Scans', async () => {
  await expect(t.runAs(anna.auth, 'select * from checkin_display($1)', [event])).rejects.toThrow('Nur der Vorstand')
  for (const sql of [
    'select * from private.event_secrets',
    'select * from private.checkin_tickets',
    `select private.checkin_code('${event}', 1)`,
  ]) {
    await expect(t.runAs(anna.auth, sql), sql).rejects.toThrow('permission denied')
  }
})

it('Admin kann Check-ins nachtragen und löschen, auch nach dem Fenster', async () => {
  const closed = await addOpenEvent(-60, -5)
  await t.runAs(admin.auth, 'insert into attendances (member_id, event_id) values ($1, $2)', [anna.id, closed])
  expect((await t.balance(anna.id)).attendance_available).toBe(3)
  await t.runAs(admin.auth, 'delete from attendances where member_id = $1 and event_id = $2', [anna.id, closed])
  await t.runAs(admin.auth, 'delete from events where id = $1', [closed])
  expect(await t.run('select * from private.event_secrets where event_id = $1', [closed])).toEqual([])
})
