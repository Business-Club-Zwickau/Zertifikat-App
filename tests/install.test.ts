import { expect, it, vi } from 'vitest'

vi.stubGlobal('window', { matchMedia: () => ({ matches: false }), addEventListener: () => {} })
const { phoneKind } = await import('../src/account/install')

it.each([
  ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1', 5, 'iphone'],
  ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15', 5, 'iphone'],
  ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15', 0, undefined],
  ['Mozilla/5.0 (Linux; Android 16; K) AppleWebKit/537.36 Chrome/147.0.0.0 Mobile Safari/537.36', 5, 'android'],
  ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/147.0.0.0 Safari/537.36', 10, undefined],
])('erkennt das Gerät: %s mit %i Berührungspunkten', (userAgent, touchPoints, kind) => {
  expect(phoneKind(userAgent, touchPoints)).toBe(kind)
})
