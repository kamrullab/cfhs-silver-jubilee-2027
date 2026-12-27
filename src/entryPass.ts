export type EntryPass = {
  id: string
  fullName: string
  verificationReference: string
  category: string
  batch?: string | null
  guestNumber?: number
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
