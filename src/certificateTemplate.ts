import fontkit from '@pdf-lib/fontkit'
import { PDFDocument, rgb, type PDFFont } from 'pdf-lib'
import { CLUB_NAME } from '../supabase/functions/_shared/club'
import { formatDate } from './format'

export type CertificateData = {
  name: string
  number: number
  /** Like "2026-12-25". */
  createdOn: string
  contributionUsed: number
  attendanceUsed: number
}

/*
 * Text und Layout des Zertifikats. Alles, was sich daran ändert, steht hier.
 *
 * Seite: A4 hoch, 210 x 297 mm. "y" ist der Abstand vom oberen Rand zur
 * Grundlinie der Schrift in mm, "size" die Schriftgröße in Punkt.
 */
const PAGE = { width: 210, height: 297, margin: 25 }
const BLUE = rgb(0x1b / 255, 0x3a / 255, 0x5c / 255)
const RED = rgb(0xa8 / 255, 0x23 / 255, 0x2f / 255) // nur für schmale Balken
const TEXT = rgb(0x14 / 255, 0x17 / 255, 0x1a / 255)
const LINE = rgb(0xc6 / 255, 0xce / 255, 0xd6 / 255)

type Line = { text: string; y: number; size: number; bold?: boolean; color?: typeof TEXT }

const lines = (data: CertificateData): Line[] => [
  { text: CLUB_NAME, y: 35, size: 16, bold: true, color: BLUE },
  { text: 'Zertifikat', y: 85, size: 44, bold: true, color: BLUE },
  { text: 'Mitglied mit besonderem Engagement', y: 100, size: 18, color: BLUE },
  { text: data.name, y: 135, size: 28, bold: true },
  { text: `hat sich im ${CLUB_NAME} besonders engagiert`, y: 151, size: 13 },
  { text: 'und dafür 100 Punkte gesammelt:', y: 158, size: 13 },
  { text: `${data.contributionUsed} Punkte aus Mitarbeit im Verein`, y: 171, size: 13, bold: true },
  { text: `${data.attendanceUsed} Punkte aus der Teilnahme an Veranstaltungen`, y: 178, size: 13, bold: true },
  { text: `Zwickau, ${formatDate(data.createdOn)}`, y: 205, size: 13 },
  { text: `Zertifikat Nr. ${data.number}`, y: 280, size: 10 },
]

/** Waagerechte Balken: Abstand von oben, Länge und Dicke in mm. */
const BARS = [
  { y: 41, length: 160, thickness: 0.8, color: RED },
  { y: 273, length: 160, thickness: 0.3, color: LINE },
]

/** Unterschriftenfelder nebeneinander: Beginn von links, Länge, Beschriftung. */
const SIGNATURES = { y: 245, size: 10, fields: [
  { x: 25, length: 70, label: 'Für den Vorstand' },
  { x: 115, length: 70, label: 'Für den Vorstand' },
] }

/* Ab hier nur noch Technik. */

const mm = (value: number) => (value * 72) / 25.4

/** Long names get a smaller font instead of running off the page. */
function fittingSize(font: PDFFont, { text, size }: Line) {
  const available = mm(PAGE.width - 2 * PAGE.margin)
  return Math.min(size, (size * available) / font.widthOfTextAtSize(text, size))
}

export async function drawCertificate(data: CertificateData, fonts: { regular: ArrayBuffer; bold: ArrayBuffer }) {
  const pdf = await PDFDocument.create()
  pdf.registerFontkit(fontkit)
  pdf.setTitle(`Zertifikat Nr. ${data.number}`)
  pdf.setAuthor(CLUB_NAME)
  // Whole fonts: pdf-lib's subsetting drops letters from this font.
  const regular = await pdf.embedFont(fonts.regular)
  const bold = await pdf.embedFont(fonts.bold)
  const page = pdf.addPage([mm(PAGE.width), mm(PAGE.height)])
  const fromTop = (y: number) => mm(PAGE.height - y)

  for (const line of lines(data)) {
    const font = line.bold ? bold : regular
    page.drawText(line.text, {
      x: mm(PAGE.margin),
      y: fromTop(line.y),
      size: fittingSize(font, line),
      font,
      color: line.color ?? TEXT,
    })
  }
  for (const { y, length, thickness, color } of BARS) {
    page.drawRectangle({ x: mm(PAGE.margin), y: fromTop(y), width: mm(length), height: mm(thickness), color })
  }
  for (const { x, length, label } of SIGNATURES.fields) {
    page.drawRectangle({ x: mm(x), y: fromTop(SIGNATURES.y), width: mm(length), height: mm(0.3), color: TEXT })
    page.drawText(label, { x: mm(x), y: fromTop(SIGNATURES.y + 5), size: SIGNATURES.size, font: regular, color: TEXT })
  }
  return pdf.save()
}
