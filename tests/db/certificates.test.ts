import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestDb, type TestDb } from './helpers'

type Person = { id: string; auth: string }
let t: TestDb
let admin: Person, anna: Person, ben: Person

beforeAll(async () => {
  t = await createTestDb()
  admin = await t.addMember('admin')
})
afterAll(() => t.db.close())

/** 50 contribution and 60 attendance: enough for exactly one certificate. */
async function givePoints(memberId: string) {
  await t.addContribution(memberId, await t.addSemester(), 'board')
  await t.addAttendances(memberId, ...Array(3).fill('stock_exchange_license'))
}
const create = async (person: Person, by = admin) =>
  (await t.runAs(by.auth, 'select * from create_certificate($1)', [person.id]))[0]
const upload = (path: string, by = admin) =>
  t.runAs(by.auth, `insert into storage.objects (bucket_id, name) values ('certificates', $1)`, [path])
const attach = (id: string, path: string, by = admin) =>
  t.runAs(by.auth, 'select attach_certificate_scan($1, $2)', [id, path])
const cancel = (id: string, by = admin) => t.runAs(by.auth, 'select cancel_certificate($1)', [id])
const removeFile = (path: string, by = admin) =>
  t.runAs(by.auth, 'delete from storage.objects where name = $1 returning name', [path])
const visibleFiles = async (person: Person) =>
  (await t.runAs(person.auth, 'select name from storage.objects')).map((f) => f.name)
const notifications = async (person: Person) =>
  (await t.runAs(person.auth, 'select kind from notifications order by created_at')).map((n) => n.kind)
async function issue(person: Person) {
  const certificate = await create(person)
  const path = `${person.id}/${certificate.id}.pdf`
  await upload(path)
  await attach(certificate.id, path)
  return { id: certificate.id as string, number: certificate.number as string, path }
}

beforeEach(async () => {
  anna = await t.addMember()
  ben = await t.addMember()
  await givePoints(anna.id)
})

describe('Erstellen', () => {
  it('kein Admin erstellt sein eigenes Zertifikat, ein anderer schon', async () => {
    const second = await t.addMember('admin')
    await givePoints(second.id)
    await expect(create(second, second)).rejects.toThrow('anderer Admin')
    expect(await create(second)).toMatchObject({ attendance_used: 50, contribution_used: 50, issued_at: null })
  })

  it('Mitglieder erstellen, hinterlegen und stornieren nichts', async () => {
    const certificate = await create(anna)
    await expect(create(anna, anna)).rejects.toThrow('Nur der Vorstand')
    await expect(create(ben, anna)).rejects.toThrow('Nur der Vorstand')
    await expect(attach(certificate.id, 'x', anna)).rejects.toThrow('Nur der Vorstand')
    await expect(cancel(certificate.id, anna)).rejects.toThrow('Nur der Vorstand')
    await expect(t.runAs(null, 'select create_certificate($1)', [anna.id])).rejects.toThrow('permission denied')
  })
})

describe('Unterschriebener Scan', () => {
  it('erst nach dem Hinterlegen lesbar, und nur für das Mitglied und Admins', async () => {
    const certificate = await create(anna)
    const path = `${anna.id}/${certificate.id}.pdf`
    await upload(path)
    expect(await visibleFiles(anna)).toEqual([])
    await attach(certificate.id, path)
    expect(await visibleFiles(anna)).toEqual([path])
    expect(await visibleFiles(ben)).toEqual([])
    expect(await visibleFiles(admin)).toContain(path)
    expect(await t.runAs(null, 'select * from storage.objects')).toEqual([])
    expect(await notifications(anna)).toEqual(['certificate_created', 'certificate_issued'])
  })

  it('ohne passende Datei wird nichts ausgestellt', async () => {
    const certificate = await create(anna)
    await expect(attach(certificate.id, `${anna.id}/${certificate.id}.pdf`)).rejects.toThrow('nicht angekommen')
    await upload(`${ben.id}/fremd.pdf`)
    await expect(attach(certificate.id, `${ben.id}/fremd.pdf`)).rejects.toThrow('nicht angekommen')
  })

  it('Mitglieder können keine Dateien hochladen oder löschen', async () => {
    const { path } = await issue(anna)
    await expect(upload(`${anna.id}/x.pdf`, anna)).rejects.toThrow('row-level security')
    expect(await removeFile(path, anna)).toEqual([])
  })

  it('Austausch des Scans benachrichtigt nicht noch einmal', async () => {
    const { id } = await issue(anna)
    await upload(`${anna.id}/${id}.jpg`)
    await attach(id, `${anna.id}/${id}.jpg`)
    expect(await notifications(anna)).toEqual(['certificate_created', 'certificate_issued'])
  })

  it('der Speicher ist privat', async () => {
    expect(await t.run("select public from storage.buckets where id = 'certificates'")).toEqual([{ public: false }])
  })
})

describe('Stornieren', () => {
  it('bucht die Punkte zurück, die Nummer bleibt verbraucht', async () => {
    const before = await t.balance(anna.id)
    const { id, number, path } = await issue(anna)
    expect((await t.balance(anna.id)).certificate_possible).toBe(false)
    await expect(cancel(id)).rejects.toThrow('zuerst gelöscht')
    await removeFile(path)
    await cancel(id)
    expect(await t.balance(anna.id)).toEqual(before)
    expect(await notifications(anna)).toContain('certificate_cancelled')
    await expect(cancel(id)).rejects.toThrow('schon storniert')
    await expect(attach(id, path)).rejects.toThrow('storniert')
    expect((await create(anna)).number).toBe(t.nextNumber(number))
  })

  it('geht auch, bevor ein Scan hinterlegt ist', async () => {
    const certificate = await create(anna)
    await cancel(certificate.id)
    expect((await t.balance(anna.id)).certificate_possible).toBe(true)
  })
})

describe('Benachrichtigungen und Löschen', () => {
  it('Mitglieder sehen nur eigene und können sie nur als gelesen markieren', async () => {
    await create(anna)
    expect(await notifications(ben)).toEqual([])
    expect(await notifications(admin)).toEqual([])
    expect(await t.runAs(ben.auth, 'update notifications set read_at = now() returning id')).toEqual([])
    expect(await t.runAs(anna.auth, 'update notifications set read_at = now() returning id')).toHaveLength(1)
    await expect(t.runAs(anna.auth, `update notifications set kind = 'certificate_issued'`)).rejects.toThrow(
      'permission denied',
    )
    await expect(t.runAs(null, 'select * from notifications')).rejects.toThrow('permission denied')
  })

  it('ein Mitglied lässt sich erst löschen, wenn seine Scans weg sind', async () => {
    const { path } = await issue(anna)
    const remove = () => t.runAs(admin.auth, 'delete from members where id = $1 returning id', [anna.id])
    await expect(remove()).rejects.toThrow('unterschriebenen Zertifikate')
    await removeFile(path)
    expect(await remove()).toHaveLength(1)
    expect(await t.run('select * from notifications where member_id = $1', [anna.id])).toEqual([])
  })
})

// Supabase refuses such statements when they come from the app; the test database does not.
it('keine Datenbankfunktion ändert oder löscht etwas ohne WHERE', async () => {
  const functions = await t.run(`
    select proname, prosrc from pg_proc where pronamespace in ('public'::regnamespace, 'private'::regnamespace)`)
  const statements = functions.flatMap(({ proname, prosrc }) =>
    (prosrc as string)
      .split(';')
      .filter((sql) => /(^|\n)\s*(update|delete from)\s/i.test(sql))
      .map((sql) => ({ proname, sql })),
  )
  expect(statements.length).toBeGreaterThan(5)
  expect(statements.filter(({ sql }) => !/\swhere\s/i.test(sql))).toEqual([])
})
