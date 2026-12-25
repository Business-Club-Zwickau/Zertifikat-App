import fontkit from '@pdf-lib/fontkit'
import { PDFDocument, rgb, type PDFFont } from 'pdf-lib'
import { CLUB_EMAIL, CLUB_NAME } from '../../supabase/functions/_shared/club'
import {
  attendanceRows,
  contributionRows,
  summaryOrder,
  type CertificateItem,
  type CertificateRow,
} from './certificateItems'

export type CertificateData = {
  name: string
  /** Like "2028-001". */
  number: string
  /** Like "2026-12-25". */
  createdOn: string
  items: CertificateItem[]
}

/*
 * Text und Layout des Zertifikats. Alles, was sich daran ändert, steht hier.
 *
 * Rahmen, Wellen und Logo kommen aus certificateBackground.pdf (siehe README).
 * Maße in Pixeln wie in der Vorlage: Die Seite (A4 hoch) ist 794 x 1123 groß.
 */
const TEXTS = {
  kind: 'ZERTIFIKAT',
  title: ['Mitglied', 'mit besonderem Engagement'],
  awardedTo: 'Verliehen an',
  contributions: 'Mitarbeit',
  attendances: 'Teilnahme',
  place: 'Zwickau',
  signatures: ['1. Vorsitz', '2. Vorsitz'],
  footer: (number: string) => [`Zertifikat Nr. ${number}`, `Echtheit prüfen: Zertifikatsnummer an ${CLUB_EMAIL}`],
}

const BLUE = rgb(0x1b / 255, 0x3a / 255, 0x5c / 255)
const RED = rgb(0xa8 / 255, 0x23 / 255, 0x2f / 255) // nur für schmale Balken
const GREY = rgb(0x54 / 255, 0x6b / 255, 0x85 / 255)
const TEXT = rgb(0x14 / 255, 0x17 / 255, 0x1a / 255)
const LINE = rgb(0xc6 / 255, 0xce / 255, 0xd6 / 255)

const LEFT = 100
const WIDTH = 594
/** The list starts below the name and has to end above the date. */
const LIST = { top: 477.9, bottom: 851 }

/** Kleiner, je länger der Name ist. */
const nameSize = (name: string) => (name.length <= 31 ? 32 : name.length <= 38 ? 26 : 20)

/** Abstände der Liste: normal, und enger bei vielen Einträgen. */
const NORMAL = { size: 16, lineHeight: 22.4, padding: 4, firstHeading: 28, nextHeading: 18 }
const DENSE = { size: 15, lineHeight: 20.25, padding: 1.5, firstHeading: 14, nextHeading: 14 }

/* Ab hier nur noch Technik. */

type Color = typeof TEXT
type Shape =
  | {
      type: 'text'
      text: string
      x: number
      baseline: number
      size: number
      bold?: boolean
      color: Color
      spacing?: number
    }
  | { type: 'bar'; x: number; top: number; width: number; height: number; color: Color }

/** Width of a text in pixels. */
type Measure = (text: string, size: number, bold?: boolean) => number

/** Baseline of a line of text, placed like a browser does it with Arial. */
const baselineOf = (top: number, lineHeight: number, size: number) =>
  top + (lineHeight - 1.117 * size) / 2 + 0.905 * size

const fit = (measure: Measure, text: string, size: number, width: number, bold?: boolean) =>
  Math.min(size, (size * width) / measure(text, size, bold))

function wrap(measure: Measure, text: string, size: number, width: number) {
  const lines: string[] = []
  for (const word of text.split(/\s+/)) {
    const longer = lines.length > 0 ? `${lines[lines.length - 1]} ${word}` : word
    if (lines.length > 0 && measure(longer, size) <= width) lines[lines.length - 1] = longer
    else lines.push(word)
  }
  return lines
}

type Spacing = typeof NORMAL
type Section = { heading: string; rows: CertificateRow[] }

/** Lists below each other. With "oneLine" long titles shrink instead of wrapping. */
function layoutList(measure: Measure, sections: Section[], spacing: Spacing, oneLine = false) {
  const { size, lineHeight, padding } = spacing
  const shapes: Shape[] = []
  let top = LIST.top
  sections.forEach(({ heading, rows }, index) => {
    top += index === 0 ? spacing.firstHeading : spacing.nextHeading
    shapes.push({ type: 'bar', x: LEFT - 15, top: top + 2, width: 4, height: 17, color: RED })
    shapes.push({
      type: 'text',
      text: heading,
      x: LEFT,
      baseline: baselineOf(top, 20.8, 16),
      size: 16,
      bold: true,
      color: BLUE,
    })
    top += 24.8
    const titleWidth = WIDTH - 16 - Math.max(...rows.map(({ when }) => measure(when, size)))
    rows.forEach(({ title, when }, row) => {
      top += padding
      shapes.push({
        type: 'text',
        text: when,
        x: LEFT + WIDTH - measure(when, size),
        baseline: baselineOf(top, lineHeight, size),
        size,
        color: GREY,
      })
      for (const line of oneLine ? [title] : wrap(measure, title, size, titleWidth)) {
        shapes.push({
          type: 'text',
          text: line,
          x: LEFT,
          baseline: baselineOf(top, lineHeight, size),
          size: fit(measure, line, size, titleWidth),
          color: TEXT,
        })
        top += lineHeight
      }
      top += padding
      if (row < rows.length - 1) {
        shapes.push({ type: 'bar', x: LEFT, top, width: WIDTH, height: 1, color: LINE })
        top += 1
      }
    })
  })
  return { shapes, bottom: top }
}

/** The first way in which everything fits: normal, denser, then with summarized events. */
function fittingList(measure: Measure, items: CertificateItem[]) {
  const sections = (summarized: string[]): Section[] =>
    [
      { heading: TEXTS.contributions, rows: contributionRows(items) },
      { heading: TEXTS.attendances, rows: attendanceRows(items, summarized) },
    ].filter(({ rows }) => rows.length > 0)
  const order = summaryOrder(items)
  const attempts = [
    () => layoutList(measure, sections([]), NORMAL),
    () => layoutList(measure, sections([]), DENSE),
    ...order.map((_key, index) => () => layoutList(measure, sections(order.slice(0, index + 1)), DENSE)),
  ]
  for (const attempt of attempts) {
    const list = attempt()
    if (list.bottom <= LIST.bottom) return list.shapes
  }
  return layoutList(measure, sections(order), DENSE, true).shapes
}

/** Everything that is printed on the background, in pixels. */
export function layoutCertificate({ name, number, createdOn, items }: CertificateData, measure: Measure): Shape[] {
  const date = new Date(`${createdOn}T00:00`).toLocaleDateString('de-DE', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
  const size = nameSize(name)
  const text = (
    value: string,
    x: number,
    top: number,
    lineHeight: number,
    fontSize: number,
    color: Color,
    bold = false,
  ): Shape => ({
    type: 'text',
    text: value,
    x,
    baseline: baselineOf(top, lineHeight, fontSize),
    size: fontSize,
    bold,
    color,
  })
  const [first, second] = TEXTS.signatures
  return [
    { ...text(TEXTS.kind, LEFT, 236, 19.2, 16, GREY), spacing: 5 } as Shape,
    ...TEXTS.title.map((line, index) => text(line, LEFT, 265.2 + index * 47.04, 47.04, 42, BLUE, true)),
    { type: 'bar', x: LEFT, top: 379.3, width: 76, height: 5, color: RED },
    text(TEXTS.awardedTo, LEFT, 416.3, 18.2, 14, GREY),
    { ...text(name, LEFT, 439.5, size * 1.2, size, TEXT, true), size: fit(measure, name, size, WIDTH, true) } as Shape,
    ...fittingList(measure, items),
    text(`${TEXTS.place}, ${date}`, LEFT, 865, 22.4, 16, TEXT),
    { type: 'bar', x: LEFT, top: 949.4, width: 277, height: 1, color: TEXT },
    { type: 'bar', x: LEFT + 317, top: 949.4, width: 277, height: 1, color: TEXT },
    text(first, LEFT, 955.8, 19.6, 14, GREY),
    text(second, LEFT + 317, 955.8, 19.6, 14, GREY),
    ...TEXTS.footer(number).map((line, index) => text(line, LEFT, 998 + index * 18, 18, 12, GREY)),
  ]
}

const pt = (pixels: number) => pixels * 0.75

type Files = { regular: ArrayBuffer; bold: ArrayBuffer; background: ArrayBuffer }

export async function drawCertificate(data: CertificateData, files: Files) {
  const pdf = await PDFDocument.create()
  pdf.registerFontkit(fontkit)
  pdf.setTitle(`Zertifikat Nr. ${data.number}`)
  pdf.setAuthor(CLUB_NAME)
  // Whole fonts: pdf-lib's subsetting drops letters from this font.
  const regular = await pdf.embedFont(files.regular)
  const bold = await pdf.embedFont(files.bold)
  const [background] = await pdf.embedPdf(files.background)

  const [width, height] = [(210 * 72) / 25.4, (297 * 72) / 25.4]
  const page = pdf.addPage([width, height])
  page.drawPage(background, { x: 0, y: 0, width, height })

  // Characters that the font does not have, e.g. emojis in titles, would become empty boxes.
  const known = new Set(regular.getCharacterSet())
  const printable = (text: string) =>
    [...text]
      .filter((letter) => known.has(letter.codePointAt(0)!))
      .join('')
      .replace(/\s+/g, ' ')
      .trim()
  const items = data.items.map((item) => ({
    ...item,
    title: item.title && printable(item.title),
    team: item.team && printable(item.team),
  }))

  const font = (isBold?: boolean): PDFFont => (isBold ? bold : regular)
  const measure: Measure = (text, size, isBold) => font(isBold).widthOfTextAtSize(text, size)
  for (const shape of layoutCertificate({ ...data, items }, measure)) {
    if (shape.type === 'bar') {
      const { x, top, color } = shape
      page.drawRectangle({
        x: pt(x),
        y: height - pt(top + shape.height),
        width: pt(shape.width),
        height: pt(shape.height),
        color,
      })
      continue
    }
    const { text, x, baseline, size, color, spacing } = shape
    let left = x
    for (const part of spacing ? [...text] : [text]) {
      page.drawText(part, { x: pt(left), y: height - pt(baseline), size: pt(size), font: font(shape.bold), color })
      left += measure(part, size, shape.bold) + (spacing ?? 0)
    }
  }
  return pdf.save()
}
