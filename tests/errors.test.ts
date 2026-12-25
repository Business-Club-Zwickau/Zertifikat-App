import { expect, it } from 'vitest'
import { describeError, InputError } from '../src/shared/errors'

it.each([
  'TypeError: Failed to fetch',
  'TypeError: NetworkError when attempting to fetch resource.',
  'TypeError: Load failed',
])('ohne Verbindung: %s', (message) => expect(describeError({ code: '', message })).toContain('Internetverbindung'))

it('andere Fehler schieben es nicht auf die Verbindung und nennen die Ursache', () => {
  const text = describeError({ code: '21000', message: 'UPDATE requires a WHERE clause' })
  expect(text).not.toContain('Internetverbindung')
  expect(text).toContain('21000 · UPDATE requires a WHERE clause')
})

it('eigene Meldungen bleiben, wie sie sind', () => {
  expect(describeError(new InputError('Bitte wählen.'))).toBe('Bitte wählen.')
  expect(describeError({ code: 'P0001', message: 'Nur der Vorstand.' })).toBe('Nur der Vorstand.')
})
