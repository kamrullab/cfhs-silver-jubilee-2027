import { canonicalSiteOrigin } from './siteOrigin'

export type EntryPass = {
  id: string
  fullName: string
  verificationReference: string
  category: string
  batch?: string | null
  guestNumber?: number
  portrait?: string | null
}

export type CardSnapshot = EntryPass & {
  guests: { name: string; verificationReference: string }[]
}

export function entryPassTitle(pass: EntryPass) {
  return pass.guestNumber ? 'প্রিয় অতিথি, আপনাকে স্বাগতম!' : 'এই মিলনমেলায় আপনাকে স্বাগতম!'
}

export function entryPassCategory(pass: EntryPass) {
  return [pass.category, pass.batch && 'ব্যাচ ' + pass.batch].filter(Boolean).join(' · ')
}

export function entryPassPalette(pass: EntryPass) {
  return pass.guestNumber
    ? { dark: '#103c32', accent: '#206651', soft: '#e7f2eb' }
    : { dark: '#32132e', accent: '#68335d', soft: '#f2e7f0' }
}

export function entryPassQr(pass: EntryPass, origin: string | URL) {
  const url = new URL('/verify', canonicalSiteOrigin(String(origin)))
  url.searchParams.set('ref', pass.verificationReference)
  return url
}

export function guestEntryPass(snapshot: CardSnapshot, index: number): EntryPass {
  const guest = snapshot.guests[index]
  return {
    id: snapshot.id, fullName: guest.name, verificationReference: guest.verificationReference,
    category: 'অতিথি', guestNumber: index + 1,
  }
}

export function entryPassFilename(pass: EntryPass) {
  return pass.guestNumber ? pass.id + '-guest-' + pass.guestNumber : pass.id
}

export function isEntryPortrait(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 120000
    && /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(value)
}

export const entryAvatar = 'data:image/svg+xml,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="#f1e5f0"/><circle cx="100" cy="74" r="35" fill="#784e75"/><path d="M35 180a65 57 0 0 1 130 0" fill="#784e75"/></svg>',
)
