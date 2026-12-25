import { expect, it } from 'vitest'
import { fitInto, startPart, zoomedPart } from '../src/shared/images'
import { splitLinks } from '../src/shared/links'

it('Adressen werden zu Links, Satzzeichen danach nicht', () => {
  expect(splitLinks('Mehr auf https://example.org/a?b=1. Oder (www.example.org)!')).toEqual([
    { text: 'Mehr auf ' },
    { text: 'https://example.org/a?b=1', href: 'https://example.org/a?b=1' },
    { text: '. Oder (' },
    { text: 'www.example.org', href: 'https://www.example.org' },
    { text: ')!' },
  ])
  expect(splitLinks('Ohne Link')).toEqual([{ text: 'Ohne Link' }])
  expect(splitLinks('javascript:alert(1)')).toEqual([{ text: 'javascript:alert(1)' }])
})

it('Bilder werden auf 1600 Pixel verkleinert, nie vergrößert', () => {
  expect(fitInto(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 })
  expect(fitInto(3000, 4000, 1600)).toEqual({ width: 1200, height: 1600 })
  expect(fitInto(800, 600, 1600)).toEqual({ width: 800, height: 600 })
})

it('der Ausschnitt ist zuerst so groß wie möglich, bei Hochformat eher von oben', () => {
  expect(startPart({ width: 3000, height: 4000 }, 1)).toEqual({ x: 0, y: 250, width: 3000, height: 3000 })
  expect(startPart({ width: 4000, height: 3000 }, 1)).toEqual({ x: 500, y: 0, width: 3000, height: 3000 })
  expect(startPart({ width: 4000, height: 3000 }, 4 / 3)).toEqual({ x: 0, y: 0, width: 4000, height: 3000 })
})

it('der Ausschnitt bleibt beim Verschieben und Vergrößern im Bild', () => {
  const image = { width: 4000, height: 3000 }
  const half = zoomedPart(image, 1, startPart(image, 1), 2)
  expect(half).toEqual({ x: 1250, y: 750, width: 1500, height: 1500 })
  expect(zoomedPart(image, 1, half, 1, { x: 9999, y: -9999 })).toEqual({ x: 2500, y: 0, width: 1500, height: 1500 })
  expect(zoomedPart(image, 1, half, 0.01).width).toBe(3000)
  expect(zoomedPart(image, 1, half, 100).width).toBe(750)
})
