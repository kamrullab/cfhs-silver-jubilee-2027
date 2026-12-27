import { asciiDigits } from './formInput'

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export function attendanceReference(value: string) {
  const input = value.trim()
  if (uuid.test(input)) return input
  if (input.length > 2048) return null
  try {
    const url = new URL(input)
    const reference = url.searchParams.get('ref')
    return ['http:', 'https:'].includes(url.protocol) && /^\/(verify|my-registration)\/?$/.test(url.pathname)
      && reference && uuid.test(reference) ? reference : null
  } catch { return null }
}

export function attendanceCode(value: unknown) {
  if (typeof value !== 'string' || value.length > 40) return null
  const input = asciiDigits(value.trim()).toUpperCase()
  const match = /^(?:CFHS-SJ27-)?(\d{1,16})$/.exec(input)
  if (!match) return null
  const serial = match[1].replace(/^0+/, '')
  return serial ? 'CFHS-SJ27-' + serial.padStart(6, '0') : null
}
