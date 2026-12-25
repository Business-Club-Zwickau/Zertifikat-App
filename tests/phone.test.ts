import { expect, it } from 'vitest'
import { formatPhone, normalizePhone, whatsAppLink } from '../src/club/phone'

it('versteht übliche Schreibweisen', () => {
  for (const input of [
    '0151 23456789',
    '0151/234-567 89',
    '+49 151 23456789',
    '0049 151 23456789',
    '+49 (0)151 23456789',
  ]) {
    expect(normalizePhone(input), input).toBe('+4915123456789')
  }
  expect(normalizePhone('+43 660 1234567')).toBe('+436601234567')
})

it('lehnt ab, was keine Nummer ist', () => {
  for (const input of ['', 'keine', '12345', '0151 abc', '151 23456789'])
    expect(normalizePhone(input), input).toBeUndefined()
})

it('zeigt die Nummer lesbar und bietet WhatsApp nur für Handys an', () => {
  expect(formatPhone('+4915123456789')).toBe('0151 23456789')
  expect(formatPhone('+49375123456')).toBe('0375123456')
  expect(formatPhone('+436601234567')).toBe('+436601234567')
  expect(whatsAppLink('+4915123456789')).toBe('https://wa.me/4915123456789')
  expect(whatsAppLink('+49375123456')).toBeUndefined()
})
