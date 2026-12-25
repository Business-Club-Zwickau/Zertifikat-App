import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'
import { createTestDb, type TestDb } from './helpers'

type Person = { id: string; auth: string }
let t: TestDb
let admin: Person, editor: Person, anna: Person

beforeAll(async () => {
  t = await createTestDb()
  admin = await t.addMember('admin')
  editor = await t.addMember('editor')
})
afterAll(() => t.db.close())
beforeEach(async () => {
  await t.run('delete from attendances')
  await t.run('delete from events')
  anna = await t.addMember()
})

/** Created by an admin like in the app; the window is given in minutes from now. */
async function addEvent(title: string, { from = -10, until = 60, stand = true, publish = true } = {}) {
  const [row] = await t.runAs(
    admin.auth,
    `insert into events (title, point_key, starts_at, ends_at, checkin_from, checkin_until, stand_checkin)
     select $1, 'talk', w.a, w.b, w.a, w.b, $4
     from (select now() + $2 * interval '1 minute' a, now() + $3 * interval '1 minute' b) w returning id`,
    [title, from, until, stand],
  )
  if (publish) await t.publish(row.id)
  return row.id as string
}
const code = async () => (await t.runAs(admin.auth, 'select stand_code() as code'))[0].code as string
const scan = async (value: string) =>
  (await t.runAs(null, 'select scan_checkin_code($1) as ticket', [value]))[0].ticket as string
const checkIn = async (person: Person) =>
  (await t.runAs(person.auth, 'select * from check_in($1)', [await scan(await code())]))[0]

it('derselbe Code bringt die Punkte des Events, dessen Check-in gerade offen ist', async () => {
  await addEvent('Vorbei', { from: -200, until: -100 })
  const now = await addEvent('Heute')
  await addEvent('Später', { from: 100, until: 200 })
  expect(await code()).toMatch(/^[0-9a-f]{20}$/)
  expect(await checkIn(anna)).toEqual({ event_id: now, title: 'Heute', points: 3, already_checked_in: false })
  expect(await checkIn(anna)).toMatchObject({ already_checked_in: true })

  await t.run(`update events set checkin_until = now() - interval '1 second' where id = $1`, [now])
  await expect(checkIn(anna)).rejects.toThrow('kein Check-in geöffnet')
  await t.run(`update events set checkin_from = now() where title = 'Später'`)
  expect(await checkIn(anna)).toMatchObject({ title: 'Später', already_checked_in: false })
})

it('gilt nicht für Entwürfe und nicht für Events mit wechselndem Code', async () => {
  await addEvent('Entwurf', { publish: false })
  await expect(checkIn(anna)).rejects.toThrow('kein Check-in geöffnet')
  const strict = await addEvent('Exkursion', { stand: false })
  await expect(checkIn(anna)).rejects.toThrow('gilt der Aufsteller nicht')
  const [{ ticket }] = await t.run(
    'select scan_checkin_code(private.checkin_code($1, private.checkin_period())) as ticket',
    [strict],
  )
  expect((await t.runAs(anna.auth, 'select * from check_in($1)', [ticket]))[0]).toMatchObject({ title: 'Exkursion' })
})

it('der wechselnde Code funktioniert als Ersatz auch, wenn der Aufsteller gilt', async () => {
  const event = await addEvent('Heute')
  const [{ code: changing }] = await t.runAs(admin.auth, 'select code from checkin_display($1)', [event])
  expect(await scan(changing)).toBeTruthy()
})

it('nach dem Austausch gilt der alte Code nicht mehr', async () => {
  await addEvent('Heute')
  const old = await code()
  const [{ code: fresh }] = await t.runAs(admin.auth, 'select renew_stand_code() as code')
  expect(fresh).toMatch(/^[0-9a-f]{20}$/)
  expect(fresh).not.toBe(old)
  expect(await code()).toBe(fresh)
  await expect(scan(old)).rejects.toThrow('nicht mehr gültig')
  expect(await scan(fresh)).toBeTruthy()
})

it('zwei Events mit Aufsteller dürfen sich nicht überschneiden', async () => {
  const first = await addEvent('Vortrag', { from: 100, until: 200 })
  await expect(addEvent('Workshop', { from: 150, until: 250 })).rejects.toThrow('schon für „Vortrag“ vergeben')
  const other = await addEvent('Workshop', { from: 150, until: 250, stand: false })
  const allow = () => t.runAs(admin.auth, 'update events set stand_checkin = true where id = $1', [other])
  await expect(allow()).rejects.toThrow('schon für „Vortrag“ vergeben')
  await t.runAs(admin.auth, `update events set title = 'Neuer Titel', stand_checkin = true where id = $1`, [first])
  await t.runAs(admin.auth, 'delete from events where id = $1', [first])
  await allow()
  await addEvent('Direkt danach', { from: 250, until: 300 })
})

it('nur der Vorstand sieht und tauscht den Code oder ändert die Auswahl', async () => {
  const event = await addEvent('Heute')
  for (const person of [anna, editor]) {
    await expect(t.runAs(person.auth, 'select stand_code()')).rejects.toThrow('Nur der Vorstand')
    await expect(t.runAs(person.auth, 'select renew_stand_code()')).rejects.toThrow('Nur der Vorstand')
    await expect(t.runAs(person.auth, 'select * from private.stand_code')).rejects.toThrow('permission denied')
    expect(
      await t.runAs(person.auth, 'update events set stand_checkin = false where id = $1 returning id', [event]),
    ).toEqual([])
  }
  await expect(t.runAs(null, 'select stand_code()')).rejects.toThrow('permission denied')
  await expect(t.runAs(null, 'select renew_stand_code()')).rejects.toThrow('permission denied')
})
