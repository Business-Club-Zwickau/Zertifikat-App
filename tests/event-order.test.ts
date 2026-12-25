import { expect, it, vi } from 'vitest'

vi.mock('../src/shared/supabase', () => ({ supabase: {} }))
const { phaseOf, sortEvents } = await import('../src/events/events')

const now = Date.parse('2026-06-10T12:00:00Z')
const event = (id: string, starts: string, ends: string) => ({ id, starts_at: starts, ends_at: ends })

it('kommende mit dem nächsten zuerst, vergangene mit dem neuesten zuerst, laufende gehören nach oben', () => {
  const events = [
    event('später', '2026-07-01T10:00:00Z', '2026-07-01T12:00:00Z'),
    event('alt', '2026-01-01T10:00:00Z', '2026-01-01T12:00:00Z'),
    event('läuft', '2026-06-10T11:00:00Z', '2026-06-10T13:00:00Z'),
    event('neulich', '2026-06-01T10:00:00Z', '2026-06-01T12:00:00Z'),
    event('nächstes', '2026-06-11T10:00:00+00:00', '2026-06-11T12:00:00+00:00'),
  ]
  const { coming, past } = sortEvents(events, now)
  expect(coming.map((e) => e.id)).toEqual(['läuft', 'nächstes', 'später'])
  expect(past.map((e) => e.id)).toEqual(['neulich', 'alt'])
  expect(phaseOf(events[2], now)).toBe('running')
})
