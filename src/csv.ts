export type Cell = string | number | null | undefined

/**
 * CSV for a German Excel: semicolons, Windows line ends and a leading mark
 * for UTF-8. Texts that Excel would run as a formula get an apostrophe.
 */
export function toCsv(rows: Cell[][]): string {
  const format = (cell: Cell) => {
    if (typeof cell === 'number') return String(cell)
    const text = (cell ?? '').replace(/^[=+\-@\t\r]/, "'$&")
    return /[;"\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
  }
  return '\uFEFF' + rows.map((row) => row.map(format).join(';')).join('\r\n') + '\r\n'
}
