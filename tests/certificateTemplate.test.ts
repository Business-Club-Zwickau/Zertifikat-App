import { readFileSync } from 'node:fs'
import { PDFDocument } from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import { beforeAll, describe, expect, it } from 'vitest'
import type { CertificateItem } from '../src/certificates/certificateItems'
import { drawCertificate, layoutCertificate } from '../src/certificates/certificateTemplate'

const file = (path: string) => new Uint8Array(readFileSync(path)).buffer
const FONTS = 'node_modules/@expo-google-fonts/arimo'
const files = {
  regular: file(`${FONTS}/400Regular/Arimo_400Regular.ttf`),
  bold: file(`${FONTS}/700Bold/Arimo_700Bold.ttf`),
  background: file('src/certificates/certificateBackground.pdf'),
}

const team = (semester: string): CertificateItem => ({
  category: 'contribution',
  key: 'team_member',
  label: 'Teammitglied',
  team: 'Marketing-Team',
  semester,
  day: '2027-04-01',
})
const visit = (key: string, title: string | null, day: string, label = 'Vortrag'): CertificateItem => ({
  category: 'attendance',
  key,
  title,
  day,
  label,
})
const SAMPLE = [
  team('SS 2027'),
  team('WS 2027/28'),
  visit('excursion_one_day', 'Praxis-Exkursion Leipzig', '2027-03-10'),
  visit('stock_exchange_license', null, '2027-06-10', 'Börsenführerschein bestanden'),
  visit('workshop', 'Workshop „LinkedIn- und CV-Check“', '2027-10-10'),
  visit('general_meeting', 'Mitgliederversammlung', '2027-10-20'),
  visit('excursion_multi_day', 'BVH-Konferenz Frankfurt', '2027-11-10'),
]
const certificate = (items: CertificateItem[], name = 'Max Mustermann') => ({
  name,
  number: '2028-001',
  createdOn: '2028-03-03',
  items,
})

let measure: (text: string, size: number, bold?: boolean) => number
beforeAll(async () => {
  const pdf = await PDFDocument.create()
  pdf.registerFontkit(fontkit)
  const [regular, bold] = [await pdf.embedFont(files.regular), await pdf.embedFont(files.bold)]
  measure = (text, size, isBold) => (isBold ? bold : regular).widthOfTextAtSize(text, size)
})
const textsOf = (items: CertificateItem[], name?: string) =>
  layoutCertificate(certificate(items, name), measure).flatMap((shape) => (shape.type === 'text' ? shape : []))

// Left edge and baseline in pixels, measured in a browser that shows the club's own HTML template.
const TEMPLATE: [string, number, number][] = [
  ['ZERTIFIKAT', 100, 251.48],
  ['Mitglied', 100, 303.2],
  ['mit besonderem Engagement', 100, 350.23],
  ['Verliehen an', 100, 429.92],
  ['Max Mustermann', 100, 469.4],
  ['Mitarbeit', 100, 521.31],
  ['Sommersemester 2027', 527.7, 551.11],
  ['Marketing-Team, Teammitglied', 100, 551.11],
  ['Wintersemester 2027/28', 519.69, 582.5],
  ['Marketing-Team, Teammitglied', 100, 582.5],
  ['Teilnahme', 100, 625.89],
  ['März 2027', 618.41, 655.68],
  ['Praxis-Exkursion Leipzig', 100, 655.68],
  ['Juni 2027', 624.61, 687.07],
  ['Börsenführerschein, Prüfung bestanden', 100, 687.07],
  ['Oktober 2027', 597.05, 718.46],
  ['Workshop „LinkedIn- und CV-Check“', 100, 718.46],
  ['Oktober 2027', 597.05, 749.86],
  ['Mitgliederversammlung', 100, 749.86],
  ['November 2027', 580.16, 781.25],
  ['BVH-Konferenz Frankfurt', 100, 781.25],
  ['Zwickau, 3. März 2028', 100, 881.5],
  ['1. Vorsitz', 100, 970.08],
  ['2. Vorsitz', 417, 970.08],
  ['Zertifikat Nr. 2028-001', 100, 1010.86],
  ['Echtheit prüfen: Zertifikatsnummer an info@businessclubzwickau.onmicrosoft.com', 100, 1028.86],
]

it('steht Zeile für Zeile an derselben Stelle wie in der Vorlage', () => {
  const texts = textsOf(SAMPLE)
  expect(texts.map(({ text }) => text)).toEqual(TEMPLATE.map(([text]) => text))
  TEMPLATE.forEach(([text, x, baseline], index) => {
    expect(Math.abs(texts[index].x - x), text).toBeLessThan(0.6)
    expect(Math.abs(texts[index].baseline - baseline), text).toBeLessThan(0.6)
  })
})

describe('passt immer auf eine Seite', () => {
  const talks = (count: number, title = (n: number) => `Vortrag ${n}`) =>
    Array.from({ length: count }, (_, n) =>
      visit('talk', title(n), `2027-${String(1 + (n % 12)).padStart(2, '0')}-05`),
    ).sort((a, b) => a.day.localeCompare(b.day))
  const long = 'Podiumsdiskussion „Wie sich der Mittelstand in Westsachsen auf den Wandel der Arbeitswelt vorbereitet“'
  const cases: Record<string, CertificateItem[]> = {
    'nur Mitarbeit': [team('SS 2027'), team('WS 2027/28'), team('SS 2028'), team('WS 2028/29')],
    '11 Einträge': [team('SS 2027'), team('WS 2027/28'), ...talks(9)],
    '17 Vorträge': [team('SS 2027'), team('WS 2027/28'), ...talks(17)],
    'lange Titel': [team('SS 2027'), team('WS 2027/28'), ...talks(10, () => long)],
    'viele lange Titel verschiedener Art': [
      ...cases4(),
      ...['a', 'b', 'c', 'd', 'e', 'f'].map((key) => visit(key, `${long} ${long}`, '2027-05-05')),
    ],
  }
  function cases4() {
    return ['SS 2027', 'WS 2027/28', 'SS 2028', 'WS 2028/29'].map(team)
  }

  it.each(Object.entries(cases))('%s', (_title, items) => {
    const list = textsOf(items).filter(({ baseline }) => baseline > 500 && baseline < 865)
    expect(Math.max(...list.map(({ baseline }) => baseline))).toBeLessThan(849)
    for (const { text, x, size } of list) expect(x + measure(text, size), text).toBeLessThan(694.1)
    const rows = [...new Set(list.map(({ baseline }) => baseline))].sort((a, b) => a - b)
    rows.slice(1).forEach((row, index) => expect(row - rows[index]).toBeGreaterThan(20))
  })

  it('fasst Vorträge erst zusammen, wenn es anders nicht geht', () => {
    const titles = (items: CertificateItem[]) => textsOf(items).map(({ text }) => text)
    expect(titles(cases['11 Einträge'])).toContain('Vortrag 8')
    expect(titles(cases['17 Vorträge'])).toEqual(
      expect.arrayContaining(['Vortrag, 17 Termine', 'Januar 2027 bis Dezember 2027']),
    )
  })

  it.each([31, 38, 60, 90])('Name mit %i Zeichen', (length) => {
    const name = 'Maximiliane-Friederike von Hohenstein-Ernstthal zu Zwickau und Glauchau-Meerane im Erzgebirge'.slice(
      0,
      length,
    )
    const { size } = textsOf(SAMPLE, name).find(({ text }) => text === name)!
    expect(measure(name, size, true)).toBeLessThan(594.1)
  })
})

it('nennt Teilnahme nicht, wenn keine dabei ist', () => {
  expect(textsOf([team('SS 2027')]).map(({ text }) => text)).not.toContain('Teilnahme')
})

it.each(['Änne Öztürk-Groß', 'Łukasz Černý', 'Nguyễn Thị Ánh'])(
  'erzeugt eine einseitige A4-PDF für %s',
  async (name) => {
    const bytes = await drawCertificate(
      certificate([...SAMPLE, visit('talk', 'Sommerfest 🎉', '2027-12-01')], name),
      files,
    )
    // Both whole fonts are inside. Shortened ones lost letters without any error.
    expect(bytes.length).toBeGreaterThan(500_000)
    const pdf = await PDFDocument.load(bytes)
    expect(pdf.getPageCount()).toBe(1)
    const { width, height } = pdf.getPage(0).getSize()
    expect([Math.round(width), Math.round(height)]).toEqual([595, 842])
    expect(pdf.getTitle()).toBe('Zertifikat Nr. 2028-001')
  },
)
