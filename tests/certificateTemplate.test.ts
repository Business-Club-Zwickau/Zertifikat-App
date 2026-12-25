import { readFileSync } from 'node:fs'
import { PDFDocument } from 'pdf-lib'
import { expect, it } from 'vitest'
import { drawCertificate } from '../src/certificateTemplate'

const font = (path: string) => new Uint8Array(readFileSync(`node_modules/@expo-google-fonts/arimo/${path}`)).buffer
const fonts = { regular: font('400Regular/Arimo_400Regular.ttf'), bold: font('700Bold/Arimo_700Bold.ttf') }

it.each(['Änne Öztürk-Groß', 'Łukasz Černý', 'Nguyễn Thị Ánh', 'Maximiliane-Friederike von Hohenstein-Ernstthal zu Zwickau'])(
  'erzeugt eine einseitige A4-PDF für %s',
  async (name) => {
    const bytes = await drawCertificate(
      { name, number: 12, createdOn: '2026-12-25', contributionUsed: 50, attendanceUsed: 50 },
      fonts,
    )
    // Both whole fonts are inside. Shortened ones lost letters without any error.
    expect(bytes.length).toBeGreaterThan(300_000)
    const pdf = await PDFDocument.load(bytes)
    expect(pdf.getPageCount()).toBe(1)
    const { width, height } = pdf.getPage(0).getSize()
    expect([Math.round(width), Math.round(height)]).toEqual([595, 842])
    expect(pdf.getTitle()).toBe('Zertifikat Nr. 12')
  },
)
