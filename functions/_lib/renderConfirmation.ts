import { ConfirmationServiceError } from './confirmationServiceError'
import { canonicalSiteOrigin } from '../../src/siteOrigin'
import { entryAvatar, entryPassCategory, entryPassPalette, entryPassFilename, entryPassQr, entryPassTitle, guestEntryPass, isEntryPortrait } from '../../src/entryPass'
import type { CardSnapshot, EntryPass } from '../../src/entryPass'
import { create } from 'qrcode'
import { deliverRegistrationConfirmation } from './confirmationDelivery'
import type { RegistrationCard } from '../../src/registrationCard'

export type ConfirmationEnv = Partial<Parameters<typeof deliverRegistrationConfirmation>[0]> & {
  CLOUDFLARE_ACCOUNT_ID?: string
  CLOUDFLARE_BROWSER_RUN_TOKEN?: string
  SITE_ORIGIN?: string
}

const categories: Record<string, string> = {
  alumni: 'প্রাক্তন শিক্ষার্থী', student: 'বর্তমান শিক্ষার্থী', teacher: 'শিক্ষক',
  former_teacher: 'প্রাক্তন শিক্ষক', guest: 'অতিথি', other: 'অন্যান্য',
}
export type Snapshot = Omit<RegistrationCard, 'registeredAt'> & { registeredAt: string; verificationReference: string; portrait?: string | null }

function escape(value: string) {
  const entities: Record<string, string> = {
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }
  return value.replace(/[&<>"']/g, character => entities[character])
}

function qrGraphic(url: URL) {
  const { modules } = create(url.href, { errorCorrectionLevel: 'M' })
  const extent = modules.size + 8
  const cells: string[] = []
  for (let row = 0; row < modules.size; row++) {
    for (let column = 0; column < modules.size; column++) {
      if (modules.get(row, column)) cells.push(`M${column + 4} ${row + 4}h1v1h-1z`)
    }
  }
  return `<svg width="500" height="500" viewBox="0 0 ${extent} ${extent}" shape-rendering="crispEdges"><rect width="${extent}" height="${extent}" fill="white"/><path fill="#111" d="${cells.join('')}"/></svg>`
}

function cardHtml(card: EntryPass, url: URL) {
  const logoUrl = new URL('/jubilee-logo.png', url)
  const colors = entryPassPalette(card)
  const portrait = isEntryPortrait(card.portrait) ? card.portrait : entryAvatar
  return `<!doctype html><html lang="bn"><meta charset="utf-8"><meta name="referrer" content="no-referrer">
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;700&display=swap">
    <style>
    *{box-sizing:border-box}body{margin:0;background:#fbf9fc;color:${colors.dark};font:32px/1.2 "Hind Siliguri",sans-serif}
    header{position:relative;padding:52px 86px;min-height:300px;border-bottom:5px solid #d9b889;
      background:linear-gradient(135deg,${colors.dark},${colors.accent});color:#fff}
    header img{position:absolute;right:86px;top:53px;width:125px;height:auto}
    header h1{font-size:61px;margin:8px 0 12px}p,h2{margin:0}
    section{text-align:center;padding:0 86px 70px}
    .portrait{position:relative;display:block;width:192px;height:192px;margin:-86px auto 16px;
      object-fit:cover;border:8px solid #fff;border-radius:50%}
    h2{font-size:58px;overflow-wrap:anywhere}
    .category{color:${colors.accent};margin-top:8px}
    .code{margin:23px auto 41px;font-size:38px;font-weight:700}
    .code span{display:block;font-size:25px;font-weight:400;color:${colors.accent}};border-radius:99px;padding:15px 43px;font-weight:700;font-size:36px}
    .qr{width:550px;margin:0 auto 18px;padding:20px 23px;background:#fff;border:3px solid ${colors.soft};border-radius:30px}
    svg{display:block}.hint{font-weight:700}
    </style><main><header><p>চর ফকিরা উচ্চ বিদ্যালয়</p><h1>রজতজয়ন্তী ২০২৭</h1>
    <p>${entryPassTitle(card)}</p><img src="${escape(logoUrl.href)}" width="400" height="400" alt=""></header>
    <section><img class="portrait" src="${escape(portrait)}" alt=""><h2>${escape(card.fullName)}</h2>
    <p class="category">${escape(entryPassCategory(card))}</p><p class="code"><span>রেজিস্ট্রেশন আইডি</span>${escape(card.id)}</p>
    <div class="qr">${qrGraphic(url)}</div><p class="hint">প্রবেশের সময় QR কোডটি দেখান</p></section></main>`

}

export function confirmationSiteOrigin(origin?: string) {
  const siteOrigin = canonicalSiteOrigin(origin)
  if (siteOrigin.protocol !== 'https:' || siteOrigin.username || siteOrigin.password) {
    throw new Error('Invalid confirmation site origin')
  }
  return siteOrigin
}

export function publicCardSnapshot(snapshot: Snapshot): CardSnapshot {
  return {
    id: snapshot.id,
    fullName: snapshot.fullName,
    verificationReference: snapshot.verificationReference,
    category: categories[snapshot.category] ?? snapshot.category,
    batch: snapshot.batch,
    portrait: isEntryPortrait(snapshot.portrait) ? snapshot.portrait : undefined,
    guests: snapshot.guests.flatMap(guest => guest.verificationReference
      ? [{ name: guest.name, verificationReference: guest.verificationReference }] : []),
  }
}

export function confirmationCard(snapshot: Snapshot): RegistrationCard {
  return { ...snapshot, category: categories[snapshot.category] ?? 'অন্যান্য', registeredAt: new Date(snapshot.registeredAt) }
}

async function renderPassJpeg(env: ConfirmationEnv, pass: EntryPass): Promise<Blob> {
  const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_BROWSER_RUN_TOKEN: token, SITE_ORIGIN: origin } = env
  if (!account || !/^[0-9a-f]{32}$/i.test(account) || !token) {
    throw new ConfirmationServiceError('Browser Run-এর Account ID ও টোকেন যাচাই করুন। Account ID ৩২ অক্ষরের হতে হবে।')
  }
  const siteOrigin = confirmationSiteOrigin(origin)
  const verifyUrl = entryPassQr(pass, siteOrigin)
  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${account}/browser-run/screenshot`
  const options = {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      html: cardHtml(pass, verifyUrl),
      viewport: { width: 1080, height: 900 },
      screenshotOptions: { type: 'jpeg', quality: 87, fullPage: true },
      gotoOptions: { waitUntil: 'networkidle0' },
      actionTimeout: 15_000,
    }),
  }
  let response = await fetch(endpoint, options)
  const retryAfter = response.headers.get('Retry-After')
  if (response.status === 429 && retryAfter && /^\d+$/.test(retryAfter) && Number(retryAfter) <= 5) {
    await response.body?.cancel()
    await new Promise(resolve => setTimeout(resolve, Number(retryAfter) * 1000))
    response = await fetch(endpoint, options)
  }
  if (!response.ok) {
    const details = await response.json().catch(() => null) as { errors?: { code?: number }[] } | null
    const code = details?.errors?.[0]?.code
    throw new ConfirmationServiceError('Browser Run কার্ড তৈরি করতে পারেনি। HTTP ' + response.status + (typeof code === 'number' ? ', Cloudflare ' + code : '') + '।')
  }
  if (response.headers.get('Content-Type')?.split(';')[0] !== 'image/jpeg') {
    throw new ConfirmationServiceError('Browser Run থেকে আইডি কার্ডের ছবি পাওয়া যায়নি।')
  }
  return response.blob()
}

export function renderConfirmationJpeg(env: ConfirmationEnv, snapshot: Snapshot) {
  return renderPassJpeg(env, publicCardSnapshot(snapshot))
}

export async function renderConfirmationPasses(env: ConfirmationEnv, snapshot: Snapshot) {
  const card = publicCardSnapshot(snapshot)
  const passes = [card, ...card.guests.map((_, index) => guestEntryPass(card, index))]
  const images: { filename: string; jpeg: Blob }[] = []
  for (const pass of passes) {
    images.push({
      filename: entryPassFilename(pass) + '.jpg', jpeg: await renderPassJpeg(env, pass),
    })
  }
  const [main, ...guestCards] = images
  return { jpeg: main.jpeg, guestCards }
}

export async function renderAndDeliverConfirmation(env: ConfirmationEnv, registrationRowId: number, snapshot: Snapshot) {
  const { SITE_ORIGIN: origin, SUPABASE_URL: base, SUPABASE_SERVICE_ROLE_KEY: key,
    RESEND_API_KEY: resend, RESEND_FROM_EMAIL: sender, CARD_DOWNLOAD_SECRET: downloadSecret } = env
  if (!base || !key || !resend || !sender || !downloadSecret) {
    throw new Error('Confirmation services are not configured')
  }
  const siteOrigin = confirmationSiteOrigin(origin)
  const emailUrl = new URL('/rest/v1/confirmation_emails', base)
  emailUrl.search = new URLSearchParams({ select: 'status', registration_id: `eq.${registrationRowId}` }).toString()
  const emailResponse = await fetch(emailUrl, { headers: { apikey: key, Authorization: `Bearer ${key}` } })
  if (!emailResponse.ok) throw new Error('Confirmation delivery state unavailable')
  const [email] = await emailResponse.json() as { status: string }[]
  if (email?.status === 'submitted') return

  await deliverRegistrationConfirmation({
    SUPABASE_URL: base, SUPABASE_SERVICE_ROLE_KEY: key, RESEND_API_KEY: resend,
    RESEND_FROM_EMAIL: sender, CARD_DOWNLOAD_SECRET: downloadSecret,
  }, { registrationRowId, card: confirmationCard(snapshot), ...await renderConfirmationPasses(env, snapshot), siteOrigin })
}
