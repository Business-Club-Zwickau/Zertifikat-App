import { readdirSync, readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { createTestDb, type TestDb } from './helpers'

type Person = { id: string; auth: string }
let t: TestDb
let admin: Person, editor: Person, anna: Person

beforeAll(async () => {
  t = await createTestDb()
  admin = await t.addMember('admin')
  editor = await t.addMember('editor')
  anna = await t.addMember()
})
afterAll(() => t.db.close())

const store = (path: string) =>
  t.runAs(admin.auth, `insert into storage.objects (bucket_id, name) values ('content', $1)`, [path])
const removeFile = (path: string) => t.runAs(admin.auth, 'delete from storage.objects where name = $1', [path])
async function addContact() {
  const [{ id }] = await t.runAs(
    admin.auth,
    `insert into club_contacts (name, task) values ('Erika Muster', 'Vorsitz') returning id`,
  )
  return id as string
}
const addDetails = (id: string, consent: string | null, phone = '', photo: string | null = null, by = admin) =>
  t.runAs(
    by.auth,
    'insert into club_contact_details (contact_id, consent_on, phone, photo_path) values ($1, $2, $3, $4)',
    [id, consent, phone, photo],
  )
const seenPhotos = (person: Person | null) =>
  t.runAs(person?.auth ?? null, `select name from storage.objects where name like 'club/%.jpg'`)
const seenPhones = (person: Person) => t.runAs(person.auth, 'select phone from club_contact_details')

it('Telefonnummer und Porträt gibt es nur mit Datum der Einwilligung', async () => {
  const id = await addContact()
  await expect(addDetails(id, null, '+4915123456789')).rejects.toThrow('consent_first')
  await expect(addDetails(id, '2026-12-01', '', 'club/fehlt.jpg')).rejects.toThrow('nicht angekommen')
  await store('club/a.jpg')
  expect(await seenPhotos(anna)).toEqual([])
  await addDetails(id, '2026-12-01', '+4915123456789', 'club/a.jpg')
  expect(await seenPhones(anna)).toEqual([{ phone: '+4915123456789' }])
  expect(await seenPhotos(anna)).toEqual([{ name: 'club/a.jpg' }])
  expect(await seenPhotos(null)).toEqual([])
  await expect(t.runAs(null, 'select * from club_contact_details')).rejects.toThrow('permission denied')

  await expect(t.runAs(admin.auth, 'update club_contact_details set consent_on = null')).rejects.toThrow(
    'consent_first',
  )
  // Consent that only begins later
  await t.runAs(admin.auth, `update club_contact_details set consent_on = '2999-01-01'`)
  expect(await seenPhones(anna)).toEqual([])
  expect(await seenPhotos(anna)).toEqual([])

  // Withdrawn: both go at once, the file first.
  const withdraw = () => t.runAs(admin.auth, 'delete from club_contact_details where contact_id = $1 returning 1', [id])
  await expect(withdraw()).rejects.toThrow('aus dem Speicher')
  await removeFile('club/a.jpg')
  expect(await withdraw()).toHaveLength(1)
  expect(await t.runAs(anna.auth, 'select name from club_contacts')).toEqual([{ name: 'Erika Muster' }])
  await t.runAs(admin.auth, 'delete from club_contacts where id = $1', [id])
})

it('endet die Aufgabe, geht der ganze Eintrag, aber nie ohne die Bilddatei', async () => {
  const id = await addContact()
  await store('club/b.jpg')
  await addDetails(id, '2026-12-01', '', 'club/b.jpg')
  const remove = () => t.runAs(admin.auth, 'delete from club_contacts where id = $1 returning 1', [id])
  await expect(remove()).rejects.toThrow('aus dem Speicher')
  await removeFile('club/b.jpg')
  expect(await remove()).toHaveLength(1)
  expect(await t.run('select * from club_contact_details')).toEqual([])
})

it('nur Admins pflegen die Angaben, in einheitlicher Schreibweise', async () => {
  const id = await addContact()
  for (const person of [anna, editor]) {
    await expect(addDetails(id, '2026-12-01', '', null, person)).rejects.toThrow('row-level security')
  }
  for (const phone of ['0151 23456789', 'javascript:x']) {
    await expect(addDetails(id, '2026-12-01', phone), phone).rejects.toThrow('check constraint')
  }
  await store('club/satzung.pdf')
  await expect(addDetails(id, '2026-12-01', '', 'club/satzung.pdf')).rejects.toThrow('check constraint')
  await addDetails(id, '2026-12-01', '+4915123456789')
  for (const person of [anna, editor]) {
    expect(await t.runAs(person.auth, `update club_contact_details set phone = '' returning 1`)).toEqual([])
    expect(await t.runAs(person.auth, 'delete from club_contact_details returning 1')).toEqual([])
  }
})

it('vorhandene Nummern und Bilder bleiben erhalten, Mitglieder sehen sie erst mit Datum', async () => {
  const db = await PGlite.create()
  await db.exec(readFileSync('tests/db/supabase-stub.sql', 'utf8'))
  const apply = async (pick: (file: string) => boolean) => {
    for (const file of readdirSync('supabase/migrations').sort().filter(pick)) {
      await db.exec(readFileSync(`supabase/migrations/${file}`, 'utf8'))
    }
  }
  await apply((file) => file < '20261226190000')
  await db.exec(`
    insert into storage.objects (bucket_id, name) values ('content', 'club/alt.jpg');
    insert into club_contacts (name, task, phone, photo_path) values
      ('Alt', 'Vorsitz', '+4915123456789', 'club/alt.jpg'), ('Ohne', 'Finanzen', '', null);
    insert into members (name, email) values ('Anna', 'anna@example.org');
    insert into auth.users (email) values ('anna@example.org')`)
  await apply((file) => file >= '20261226190000')
  const all = await db.query('select phone, photo_path, consent_on from club_contact_details')
  expect(all.rows).toEqual([{ phone: '+4915123456789', photo_path: 'club/alt.jpg', consent_on: null }])
  const seen = await db.transaction(async (tx) => {
    await tx.exec(`select set_config('request.jwt.claims',
      json_build_object('sub', (select auth_user_id from members))::text, true); set local role authenticated`)
    return [
      (await tx.query('select * from club_contact_details')).rows,
      (await tx.query('select * from club_contacts')).rows,
    ]
  })
  expect([seen[0].length, seen[1].length]).toEqual([0, 2])
  await db.close()
})
