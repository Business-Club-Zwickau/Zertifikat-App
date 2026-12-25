import { expect, it } from 'vitest'
import { bookingRows, memberRows, type ExportData } from '../src/admin/exportData'
import { toCsv } from '../src/admin/csv'

const certificate = {
  id: 'z1',
  member_id: 'm1',
  number: '2026-007',
  items: [],
  created_on: '2026-03-01',
  attendance_used: 40,
  contribution_used: 60,
  scan_path: 'm1/z1.pdf',
  cancelled_at: null,
}
const data: ExportData = {
  members: [
    { id: 'm1', name: 'Änne Groß', email: 'aenne@example.org', role: 'member', active: true },
    { id: 'm2', name: 'Ben', email: 'ben@example.org', role: 'admin', active: false },
  ],
  balances: [
    {
      member_id: 'm1',
      contribution_available: 0,
      attendance_available: 5,
      attendance_countable: 5,
      points_missing: 95,
      certificate_possible: false,
    },
    {
      member_id: 'm2',
      contribution_available: 50,
      attendance_available: 50,
      attendance_countable: 50,
      points_missing: 0,
      certificate_possible: true,
    },
  ],
  contributions: [
    {
      id: 'c1',
      member_id: 'm1',
      points: 25,
      created_at: '2026-01-02T10:00:00Z',
      confirmation_note: 'Protokoll',
      type: { label: 'Teammitglied' },
      semester: { id: 's', label: 'WS' },
      team: { name: 'Events' },
    },
    {
      id: 'c2',
      member_id: 'm1',
      points: 50,
      created_at: '2026-01-03T10:00:00Z',
      confirmation_note: 'Protokoll',
      type: { label: 'Vorstandsamt' },
      semester: { id: 's', label: 'WS' },
      team: null,
    },
  ],
  attendances: [
    {
      id: 'a1',
      member_id: 'm1',
      points: 20,
      booked_on: '2026-01-01',
      note: null,
      type: { label: 'Börsenführerschein' },
      event: null,
    },
  ],
  certificates: [
    certificate,
    { ...certificate, id: 'z2', number: '2026-008', scan_path: null, cancelled_at: '2026-04-01T10:00:00Z' },
  ],
}

it('Mitglieder mit Punkten: nur ausgestellte Zertifikate werden gezählt', () => {
  expect(memberRows(data).slice(1)).toEqual([
    ['Änne Groß', 'aenne@example.org', 'Mitglied', 'ja', 0, 5, 5, 95, 'nein', 1],
    ['Ben', 'ben@example.org', 'Admin', 'nein', 50, 50, 50, 0, 'ja', 0],
  ])
})

it('Alle Buchungen: der Reihe nach, mit dem Vermerk, was zählt', () => {
  expect(
    bookingRows(data)
      .slice(1)
      .map((row) => row.slice(2, 8)),
  ).toEqual([
    ['01.01.2026', 'Teilnahme', 'Börsenführerschein', 'Sonderbuchung', 20, 'ja'],
    ['02.01.2026', 'Mitarbeit', 'Teammitglied', 'WS, Events', 25, 'nein'],
    ['03.01.2026', 'Mitarbeit', 'Vorstandsamt', 'WS', 50, 'ja'],
    ['01.03.2026', 'Mitarbeit', 'Zertifikat', 'Nr. 2026-007', -60, 'ja'],
    ['01.03.2026', 'Teilnahme', 'Zertifikat', 'Nr. 2026-007', -40, 'ja'],
    ['01.03.2026', 'Mitarbeit', 'Zertifikat', 'Nr. 2026-008', -60, 'nein'],
    ['01.03.2026', 'Teilnahme', 'Zertifikat', 'Nr. 2026-008', -40, 'nein'],
  ])
})

it('CSV: Sonderzeichen bleiben heil, Formeln werden entschärft', () => {
  expect(
    toCsv([
      ['a;b', 'sagt "ja"', 'zwei\nZeilen', null, -60],
      ['=1+1', '@x', '-5', 'Müller-Groß', 0],
    ]),
  ).toBe('\uFEFF"a;b";"sagt ""ja""";"zwei\nZeilen";;-60\r\n\'=1+1;\'@x;\'-5;Müller-Groß;0\r\n')
})
