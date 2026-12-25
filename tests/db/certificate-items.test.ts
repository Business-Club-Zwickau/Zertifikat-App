import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'
import { createTestDb, type TestDb } from './helpers'

type Person = { id: string; auth: string }
let t: TestDb
let admin: Person, anna: Person
beforeAll(async () => {
  t = await createTestDb()
  admin = await t.addMember('admin')
})
afterAll(() => t.db.close())
beforeEach(async () => {
  anna = await t.addMember()
})

const create = async () => (await t.runAs(admin.auth, 'select * from create_certificate($1)', [anna.id]))[0]
const book = (key: string, day: string) =>
  t.run('insert into attendances (member_id, point_key, booked_on) values ($1, $2, $3)', [anna.id, key, day])
const days = (certificate: Record<string, any>, category: string) =>
  certificate.items.filter((item: any) => item.category === category).map((item: any) => item.day)

it('listet Mitarbeit mit Team und Semester, Teilnahme mit Titel und Tag', async () => {
  const semester = await t.addSemester()
  const [team] = await t.run(`insert into teams (semester_id, name) values ($1, 'Marketing-Team') returning id`, [
    semester,
  ])
  await t.run(
    `insert into contributions (member_id, semester_id, team_id, point_key, confirmation_note)
     values ($1, $2, $3, 'team_member', 'Protokoll')`,
    [anna.id, semester, team.id],
  )
  await t.addContribution(anna.id, semester, 'board')
  const event = await t.addEvent('excursion_multi_day')
  await t.run('insert into attendances (member_id, event_id) values ($1, $2)', [anna.id, event])
  for (const day of ['2026-01-05', '2026-02-05']) await book('stock_exchange_license', day)

  const certificate = await create()
  const [{ label }] = await t.run('select label from semesters where id = $1', [semester])
  expect(certificate.items).toMatchObject([
    // Only the best role of a semester counts, so only that one is listed.
    { category: 'contribution', label: 'Vorstandsamt', team: null, semester: label, points: 50 },
    { category: 'attendance', label: 'Börsenführerschein bestanden', title: null, day: '2026-01-05' },
    { category: 'attendance', day: '2026-02-05' },
    { category: 'attendance', title: 'Termin', label: 'Exkursion, mehrtägig', day: '2026-11-05' },
  ])
  // The list stays as it is, whatever happens to the event.
  await t.run(`update events set title = 'Anders' where id = $1`, [event])
  const [again] = await t.runAs(anna.auth, 'select items from certificates')
  expect(again.items).toEqual(certificate.items)
})

it('jeder Eintrag steht auf höchstens einem gültigen Zertifikat, nach Stornierung wieder frei', async () => {
  for (let count = 0; count < 4; count++) await t.addContribution(anna.id, await t.addSemester(), 'team_lead') // 140
  for (let month = 1; month <= 9; month++) await book('excursion_one_day', `2026-0${month}-01`) // 90

  const first = await create() // 50 + 50
  expect(days(first, 'attendance')).toEqual([1, 2, 3, 4, 5].map((month) => `2026-0${month}-01`))
  expect(days(first, 'contribution')).toHaveLength(2) // 70, 20 of them left for the next one
  const second = await create() // 60 + 40
  expect(days(second, 'attendance')).toEqual([6, 7, 8, 9].map((month) => `2026-0${month}-01`))
  expect(days(second, 'contribution')).toHaveLength(2)
  const refs = [...first.items, ...second.items].map((item) => item.ref)
  expect(new Set(refs).size).toBe(13)

  await t.runAs(admin.auth, 'select cancel_certificate($1)', [first.id])
  const third = await create()
  expect(third.items).toEqual(first.items)
  expect(third.number > second.number).toBe(true)
})

it('was übersteht, zählt für das nächste Zertifikat, wird aber nicht noch einmal genannt', async () => {
  for (let count = 0; count < 4; count++) await t.addContribution(anna.id, await t.addSemester(), 'board')
  for (let month = 1; month <= 3; month++) await book('stock_exchange_license', `2026-0${month}-01`) // 60
  expect(days(await create(), 'attendance')).toHaveLength(3)
  const second = await create()
  expect(second).toMatchObject({ attendance_used: 10, contribution_used: 90 })
  expect(days(second, 'attendance')).toEqual([])
  expect(days(second, 'contribution')).toHaveLength(2)
})

it('Nummern zählen je Jahr und werden nie neu vergeben', async () => {
  const year = new Date().toLocaleDateString('en', { year: 'numeric', timeZone: 'Europe/Berlin' })
  const number = async () => {
    await t.addContribution(anna.id, await t.addSemester(), 'board')
    await t.addContribution(anna.id, await t.addSemester(), 'board')
    return (await create()).number as string
  }
  const first = await number()
  expect(first).toMatch(new RegExp(`^${year}-\\d{3}$`))
  await t.run('delete from certificates where member_id = $1', [anna.id])
  expect(await number()).toBe(t.nextNumber(first))
  await t.run('update private.certificate_counter set last_number = 999 where true')
  expect(await number()).toBe(`${year}-1000`)
  await t.run('delete from certificates where true')
  await t.run('update private.certificate_counter set year = year - 1 where true')
  expect(await number()).toBe(`${year}-001`)
})

it('was auf einem gültigen Zertifikat steht, lässt sich nicht löschen', async () => {
  for (let count = 0; count < 4; count++) await t.addContribution(anna.id, await t.addSemester(), 'board')
  const spare = await t.addSemester()
  await t.addContribution(anna.id, spare, 'team_member')
  await book('talk', '2026-01-01')
  await book('talk', '2026-02-01')
  const certificate = await create() // Uses both talks; plenty of points are left.
  await book('talk', '2026-03-01')
  const remove = (day: string) =>
    t.run('delete from attendances where member_id = $1 and booked_on = $2', [anna.id, day])
  await expect(remove('2026-01-01')).rejects.toThrow('steckt schon in einem Zertifikat')
  await remove('2026-03-01')
  const listed = certificate.items.find((item: any) => item.category === 'contribution').ref
  const removeSemester = (id: string) => t.run('delete from contributions where semester_id = $1', [id])
  await expect(removeSemester(listed)).rejects.toThrow('steckt schon in einem Zertifikat')
  await removeSemester(spare)
  await t.runAs(admin.auth, 'select cancel_certificate($1)', [certificate.id])
  await remove('2026-01-01')
  await removeSemester(listed)
})
