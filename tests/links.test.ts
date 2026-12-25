import { expect, it } from 'vitest'
import { fitInto, portraitPart } from '../src/images'
import { splitLinks } from '../src/links'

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

it('Porträts sind quadratisch, bei Hochformat eher von oben', () => {
  expect(portraitPart(3000, 4000)).toEqual({ x: 0, y: 250, side: 3000 })
  expect(portraitPart(4000, 3000)).toEqual({ x: 500, y: 0, side: 3000 })
})
