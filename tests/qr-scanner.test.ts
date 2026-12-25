import { expect, it } from 'vitest'
import { checkInCode } from '../src/checkin/QrScanner'

it('erkennt nur Check-in-Codes', () => {
  const code = '0123456789abcdef0123'
  expect(checkInCode(`https://example.org/app/?c=${code}`)).toBe(code)
  expect(checkInCode('https://example.org/app/?c=zu-kurz')).toBeUndefined()
  expect(checkInCode('https://example.org/')).toBeUndefined()
  expect(checkInCode('WIFI:S:Netz;;')).toBeUndefined()
})
