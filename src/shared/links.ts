export type TextPart = { text: string; href?: string }

/** Splits a text into plain parts and web addresses. */
export function splitLinks(text: string): TextPart[] {
  const parts: TextPart[] = []
  let end = 0
  for (const match of text.matchAll(/(?:https?:\/\/|www\.)[^\s<>"]+/gi)) {
    // A full stop or bracket after the address belongs to the sentence.
    const address = match[0].replace(/[.,;:!?)\]'“”]+$/, '')
    if (match.index > end) parts.push({ text: text.slice(end, match.index) })
    parts.push({ text: address, href: /^http/i.test(address) ? address : `https://${address}` })
    end = match.index + address.length
  }
  if (end < text.length) parts.push({ text: text.slice(end) })
  return parts
}
