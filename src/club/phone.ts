/** "0151 / 234 567 89" becomes "+4915123456789"; undefined if it is no phone number. */
export function normalizePhone(input: string) {
  const digits = input
    .replace('(0)', '')
    .replace(/[\s()/.–-]/g, '')
    .replace(/^00/, '+')
    .replace(/^0/, '+49')
  return /^\+[1-9]\d{6,14}$/.test(digits) ? digits : undefined
}

/** German numbers the way people write them, others with their country code. */
export function formatPhone(phone: string) {
  if (!phone.startsWith('+49')) return phone
  return `0${phone.slice(3)}`.replace(/^(01\d\d)/, '$1 ')
}

/** Link to a chat; German landline numbers have none. */
export function whatsAppLink(phone: string) {
  if (phone.startsWith('+49') && !/^\+491[567]/.test(phone)) return undefined
  return `https://wa.me/${phone.slice(1)}`
}
