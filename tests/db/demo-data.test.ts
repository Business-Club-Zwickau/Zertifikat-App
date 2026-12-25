import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { createTestDb, type TestDb } from './helpers'

// The scripts next to the migrations, which people run by hand.

const demo = readFileSync('supabase/vorfuehrdaten.sql', 'utf8')
const wipe = readFileSync('supabase/testdaten_loeschen.sql', 'utf8')
let t: TestDb
let admin: { id: string; auth: string }
beforeAll(async () => {
  t = await createTestDb()
  admin = await t.addMember('admin')
  await t.db.exec(demo)
})
afterAll(() => t.db.close())

const failsWith = async (sql: string, message: string) => {
  await expect(t.db.exec(sql)).rejects.toThrow(message)
  await t.db.exec('rollback')
}
const balance = async () =>
  (
    await t.run(
      `select b.contribution_available as work, b.attendance_available as visits, b.certificate_possible as possible
       from member_balances b join members m on m.id = b.member_id where m.email = 'mia@example.org'`,
    )
  )[0]
const START = { work: 60, visits: 35, possible: false }
const mia = async () => (await t.run(`select id from members where email = 'mia@example.org'`))[0].id as string

async function checkInLive() {
  const [event] = await t.run(
    `insert into events (title, point_key, starts_at, ends_at, checkin_from, checkin_until)
     values ('Vorstandstreffen (Vorführung)', 'workshop', now(), now() + interval '1 hour', now(), now() + interval '1 hour')
     returning id`,
  )
  await t.publish(event.id)
  await t.run('insert into attendances (member_id, event_id) values ($1, $2)', [await mia(), event.id])
}

it('Mia fehlt genau ein Workshop bis zum Zertifikat', async () => {
  expect(await balance()).toEqual(START)
  await checkInLive()
  expect(await balance()).toEqual({ work: 60, visits: 40, possible: true })
})

it('Vorführdaten lassen sich zurücksetzen, das Zertifikat muss vorher storniert sein', async () => {
  const [certificate] = await t.runAs(admin.auth, 'select id from create_certificate($1)', [await mia()])
  await failsWith(demo, 'Storniere zuerst')
  await t.runAs(admin.auth, 'select cancel_certificate($1)', [certificate.id])
  await t.db.exec(demo)
  expect(await balance()).toEqual(START)
  expect(await t.run(`select title from events where title like '%(Vorführung)'`)).toEqual([])
  expect((await t.run('select count(*)::int as n from events'))[0].n).toBe(6)
})

it('Testdaten löschen lässt nur Admins übrig und verlangt vorher leere Ordner', async () => {
  await t.run(`insert into storage.objects (bucket_id, name) values ('content', 'events/x/bild.jpg')`)
  await failsWith(wipe, 'Lösche zuerst die Dateien')
  await t.run(`delete from storage.objects where name = 'events/x/bild.jpg'`)
  await t.db.exec(wipe)
  expect(await t.run('select id from members')).toEqual([{ id: admin.id }])
  for (const table of [
    'events',
    'attendances',
    'contributions',
    'certificates',
    'semesters',
    'rsvps',
    'notifications',
  ]) {
    expect(await t.run(`select 1 from ${table}`), table).toEqual([])
  }
})
