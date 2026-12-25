import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createTestDb, type TestDb } from './helpers'

let t: TestDb
let admin: { id: string; auth: string }
const issue = async (memberId: string) =>
  (await t.runAs(admin.auth, 'select * from create_certificate($1)', [memberId]))[0]

beforeAll(async () => {
  t = await createTestDb()
  admin = await t.addMember('admin')
})
afterAll(() => t.db.close())

describe('Prüffälle aus dem Bauplan', () => {
  it('Vorstand, ein Jahr: 2 Zertifikate, Rest 0', async () => {
    const m = await t.addMember()
    for (let i = 0; i < 2; i++) {
      await t.addContribution(m.id, await t.addSemester(), 'board')
      await t.addAttendances(m.id, 'stock_exchange_license', 'excursion_multi_day', 'excursion_multi_day')
    }
    expect(await issue(m.id)).toMatchObject({ attendance_used: 50, contribution_used: 50 })
    expect(await issue(m.id)).toMatchObject({ attendance_used: 50, contribution_used: 50 })
    expect(await t.balance(m.id)).toMatchObject({
      contribution_available: 0,
      attendance_available: 0,
      points_missing: 100,
      certificate_possible: false,
    })
    await expect(issue(m.id)).rejects.toThrow('fehlen noch 100 Punkte')
  })

  it('Teammitglied, ein Jahr: 1 Zertifikat, Rest 5 Teilnahme', async () => {
    const m = await t.addMember()
    await t.addContribution(m.id, await t.addSemester(), 'team_member')
    await t.addContribution(m.id, await t.addSemester(), 'team_member')
    await t.addAttendances(m.id, 'stock_exchange_license', 'excursion_multi_day', 'excursion_multi_day', 'workshop')
    expect(await t.balance(m.id)).toMatchObject({ attendance_available: 55, attendance_countable: 50 })
    await issue(m.id)
    expect(await t.balance(m.id)).toMatchObject({ contribution_available: 0, attendance_available: 5 })
    await expect(issue(m.id)).rejects.toThrow('fehlen noch 95 Punkte')
  })

  it('Nur Teilnahme: nie ein Zertifikat', async () => {
    const m = await t.addMember()
    await t.addAttendances(m.id, ...Array(10).fill('stock_exchange_license'))
    expect(await t.balance(m.id)).toMatchObject({
      attendance_available: 200,
      points_missing: 50,
      certificate_possible: false,
    })
    await expect(issue(m.id)).rejects.toThrow('fehlen noch 50 Punkte')
  })
})

describe('Punkteregeln', () => {
  it('Regel 1: ohne Bestätigungsvermerk keine Mitarbeit', async () => {
    const m = await t.addMember()
    const semester = await t.addSemester()
    await expect(
      t.run(
        `insert into contributions (member_id, semester_id, point_key, confirmation_note) values ($1, $2, 'board', ' ')`,
        [m.id, semester],
      ),
    ).rejects.toThrow('confirmation_note')
  })

  it('Regel 2: je Semester zählt nur die beste Rolle', async () => {
    const m = await t.addMember()
    const semester = await t.addSemester()
    await t.addContribution(m.id, semester, 'team_member')
    await t.addContribution(m.id, semester, 'team_lead')
    expect((await t.balance(m.id)).contribution_available).toBe(35)
  })

  it('Regel 5: weniger als 50 Teilnahme wird mit Mitarbeit aufgefüllt', async () => {
    const m = await t.addMember()
    await t.addContribution(m.id, await t.addSemester(), 'board')
    await t.addContribution(m.id, await t.addSemester(), 'board')
    await t.addAttendances(m.id, 'stock_exchange_license', 'excursion_one_day')
    expect(await issue(m.id)).toMatchObject({ attendance_used: 30, contribution_used: 70 })
    expect((await t.balance(m.id)).contribution_available).toBe(30)
  })

  it('Regel 6: nur ein Check-in je Veranstaltung', async () => {
    const m = await t.addMember()
    const event = await t.addEvent('workshop')
    const checkIn = () =>
      t.run('insert into attendances (member_id, event_id) values ($1, $2) returning *', [m.id, event])
    expect((await checkIn())[0]).toMatchObject({ point_key: 'workshop', points: 5 })
    await expect(checkIn()).rejects.toThrow('duplicate key')
  })

  it('Regel 7: neue Punktwerte gelten nur für neue Buchungen', async () => {
    const m = await t.addMember()
    await t.addAttendances(m.id, 'talk')
    await t.runAs(admin.auth, `update point_values set points = 4 where key = 'talk'`)
    await t.addAttendances(m.id, 'talk')
    await t.runAs(admin.auth, `update point_values set points = 3 where key = 'talk'`)
    expect((await t.balance(m.id)).attendance_earned).toBe(7)
  })

  it('Mitarbeit und Teilnahme lassen sich nicht vertauschen', async () => {
    const m = await t.addMember()
    await expect(t.addAttendances(m.id, 'board')).rejects.toThrow('passt hier nicht')
    await expect(t.addContribution(m.id, await t.addSemester(), 'talk')).rejects.toThrow('passt hier nicht')
    await expect(t.addEvent('board')).rejects.toThrow('passt hier nicht')
  })

  it('Art einer Veranstaltung ist nach dem ersten Check-in fest', async () => {
    const m = await t.addMember()
    const event = await t.addEvent('talk')
    await t.run(`update events set point_key = 'workshop' where id = $1`, [event])
    await t.run('insert into attendances (member_id, event_id) values ($1, $2)', [m.id, event])
    await expect(t.run(`update events set point_key = 'talk' where id = $1`, [event])).rejects.toThrow('Check-ins')
  })
})

describe('Zertifikate und Löschen', () => {
  it('verbrauchte Buchungen sind geschützt, überzählige nicht', async () => {
    const m = await t.addMember()
    await t.addContribution(m.id, await t.addSemester(), 'board')
    await t.addAttendances(m.id, 'stock_exchange_license', 'stock_exchange_license', 'excursion_one_day', 'talk')
    await issue(m.id)
    await t.run(`delete from attendances where member_id = $1 and point_key = 'talk'`, [m.id])
    await expect(
      t.run(`delete from attendances where member_id = $1 and point_key = 'excursion_one_day'`, [m.id]),
    ).rejects.toThrow('steckt schon in einem Zertifikat')
    await expect(t.run('delete from contributions where member_id = $1', [m.id])).rejects.toThrow('steckt schon')
  })

  it('Löschen eines Mitglieds entfernt alles, die Nummer wird nicht neu vergeben', async () => {
    const setup = async () => {
      const m = await t.addMember()
      await t.addContribution(m.id, await t.addSemester(), 'board')
      await t.addContribution(m.id, await t.addSemester(), 'board')
      await t.run('insert into attendances (member_id, event_id) values ($1, $2)', [m.id, await t.addEvent()])
      return m
    }
    const first = await setup()
    const { number } = await issue(first.id)
    await t.run('delete from members where id = $1', [first.id])
    for (const table of ['contributions', 'attendances', 'certificates', 'team_members']) {
      expect(await t.run(`select * from ${table} where member_id = $1`, [first.id])).toEqual([])
    }
    expect((await issue((await setup()).id)).number).toBe(t.nextNumber(number))
  })
})
