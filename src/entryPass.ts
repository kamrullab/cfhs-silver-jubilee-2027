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
  return pass.guestNumber ? 'অতিথি প্রবেশপত্র' : 'মূল প্রবেশপত্র'
}

export function entryPassFields(pass: EntryPass): [string, string][] {
  return [
    [pass.guestNumber ? 'মূল রেজিস্ট্রেশন আইডি' : 'রেজিস্ট্রেশন আইডি', pass.id],
    [pass.guestNumber ? 'অতিথির নাম' : 'অংশগ্রহণকারীর নাম', pass.fullName],
    ['অংশগ্রহণের ধরন', pass.category],
    ...(pass.batch ? [['ব্যাচ', pass.batch] as [string, string]] : []),
  ]
}

export function entryPassQr(pass: EntryPass, origin: string | URL) {
  const url = new URL('/verify', origin)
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
