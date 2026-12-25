import { expect, it, vi } from 'vitest'
import { cleanupProblem, endOfPeriod, formatPeriod, type CleanupRun } from '../src/admin/retention'
import { certificateNumber } from '../src/admin/CertificatesPage'

vi.mock('../src/shared/supabase', () => ({ supabase: {} }))

it('rechnet das Ende einer Frist auch am Monatsende richtig aus', () => {
  const months = { key: '', amount: 12, unit: 'months' as const }
  expect(endOfPeriod('2026-12-24', months)).toBe('2027-12-24')
  expect(endOfPeriod('2028-02-29', months)).toBe('2029-02-28')
  expect(endOfPeriod('2026-12-24', { key: '', amount: 4, unit: 'weeks' })).toBe('2027-01-21')
  expect(endOfPeriod('2026-12-24', { key: '', amount: 5, unit: 'years' })).toBe('2031-12-24')
  expect([formatPeriod(months), formatPeriod({ key: '', amount: 1, unit: 'years' })]).toEqual(['12 Monate', '1 Jahr'])
})

it('meldet, wenn das Löschen nicht läuft', () => {
  const now = Date.parse('2027-01-10T08:00:00Z')
  const run = (changes: Partial<CleanupRun>) =>
    ({ started_at: '2027-01-10T02:17:00Z', finished_at: '2027-01-10T02:17:05Z', errors: '', ...changes }) as CleanupRun
  expect(cleanupProblem(run({}), now)).toBeUndefined()
  expect(cleanupProblem(undefined, now)).toContain('noch nicht eingeschaltet')
  expect(cleanupProblem(run({ errors: 'Ein Event-Bild: x' }), now)).toContain('Ein Event-Bild: x')
  expect(cleanupProblem(run({ finished_at: null }), now)).toContain('nicht beendet')
  expect(cleanupProblem(run({ started_at: '2027-01-07T02:17:00Z' }), now)).toContain('zwei Tagen')
})

it('versteht Zertifikatsnummern auch in anderer Schreibweise', () => {
  expect(['2028-001', 'Nr. 2028-1 ', '2028 - 0012', '2028-1234'].map(certificateNumber)).toEqual([
    '2028-001',
    '2028-001',
    '2028-012',
    '2028-1234',
  ])
  expect(certificateNumber('hallo')).toBeFalsy()
})
