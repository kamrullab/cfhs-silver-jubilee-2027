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
const statuses = {
  submitted: 'পেমেন্টের তথ্য জমা হয়েছে', unverified: 'লেনদেন যাচাই বাকি',
  verified: 'পেমেন্ট যাচাই হয়েছে', rejected: 'পেমেন্টে সমস্যা পাওয়া গেছে',
}
const taka = new Intl.NumberFormat('bn-BD', { style: 'currency', currency: 'BDT', minimumFractionDigits: 0 })
const date = new Intl.DateTimeFormat('bn-BD', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Dhaka' })

export type Snapshot = Omit<RegistrationCard, 'registeredAt'> & { registeredAt: string; verificationReference: string }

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
  return `<svg width="288" height="288" viewBox="0 0 ${extent} ${extent}" shape-rendering="crispEdges"><rect width="${extent}" height="${extent}" fill="white"/><path fill="#111" d="${cells.join('')}"/></svg>`
}

function cardHtml(card: RegistrationCard, url: URL) {
  const logoUrl = new URL('/jubilee-logo.png', url)
  const fields = [
    ['নিবন্ধন আইডি', card.id], ['নাম', card.fullName], ['মোবাইল', card.maskedMobile],
    ['ইমেইল', card.email], ['নিবন্ধনের ধরন', card.category], ['ব্যাচ', card.batch ?? 'প্রযোজ্য নয়'],
    ['নিজের টি-শার্ট', card.shirt ?? 'নেই'],
    ['অতিথির সংখ্যা', card.guests.length.toLocaleString('bn-BD')],
    ...card.guests.map((guest, index) => [
      `অতিথি ${(index + 1).toLocaleString('bn-BD')}`,
      [guest.name, guest.relationship, `টি-শার্ট: ${guest.shirt ?? 'নেই'}`].filter(Boolean).join(' · '),
    ]),
    ['নিজের নিবন্ধন ফি', taka.format(card.registrationFee / 100)],
    ['অতিথির ফি', taka.format(card.guestFee / 100)],
    ['টি-শার্ট ফি', taka.format(card.shirtFee / 100)],
    ['অতিরিক্ত অবদান', taka.format(card.contributions / 100)],
    ['সর্বমোট', taka.format(card.total / 100)],
    ['পেমেন্ট মাধ্যম', card.paymentMethod],
    ['পেমেন্টের অবস্থা', card.paymentAutoApproved ? 'স্বয়ংক্রিয়ভাবে অনুমোদিত' : statuses[card.paymentStatus]],
    ['রেজিস্ট্রেশনের সময়', date.format(card.registeredAt)],
    ['কার্ড তৈরির সময়', date.format(new Date())],
  ]
  return `<!doctype html><html lang="bn"><meta charset="utf-8"><meta name="referrer" content="no-referrer">
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;700&display=swap">
    <style>
    *{box-sizing:border-box}body{margin:0;background:#2e0e2a;color:#291e29;font:32px/1.45 "Hind Siliguri",sans-serif}
    main{margin:28px;border:3px solid #ad84a6;background:#f8f6f8}
    header{display:flex;align-items:center;justify-content:space-between;gap:30px;padding:48px 60px;background:linear-gradient(135deg,#2e0e2a,#693060);color:#eed6ec;border-bottom:6px solid #b32635}
    header img{width:150px;height:auto;flex:none}
    p,h1,dl,dd{margin:0}h1{font-size:62px;color:white}
    dl{padding:25px 60px}dl div{display:grid;grid-template-columns:32% 1fr;gap:24px;padding:10px 0;border-bottom:1px solid #e5dae4}
    dl div:nth-child(odd){background:#fff}dl div:first-child{background:#eee1ed;font-weight:700}
    dt{font-weight:700;color:#46143f}dd{overflow-wrap:anywhere}
    dl .total{background:#e3f1e7;color:#0d5835;font-weight:700;padding-inline:12px}
    footer{text-align:center;color:#46143f;padding:16px 60px 48px}svg{display:block;margin:0 auto 18px}
    </style><main><header><div><p>চর ফকিরা উচ্চ বিদ্যালয়</p><h1>রজতজয়ন্তী ২০২৭</h1><p>রেজিস্ট্রেশন কার্ড</p></div>
    <img src="${escape(logoUrl.href)}" width="400" height="400" alt=""></header>
    <dl>${fields.map(([label, value]) => `<div${label === 'সর্বমোট' ? ' class="total"' : ''}><dt>${escape(label)}</dt><dd>${escape(value)}</dd></div>`).join('')}</dl>
    <footer>${qrGraphic(url)}<p>২৫ বছরের স্মৃতি, একসাথে আগামীর পথে।</p><p>${escape(card.committeeContact)}</p></footer></main>`
}

export function confirmationSiteOrigin(origin: string) {
  const siteOrigin = new URL(origin)
  if (siteOrigin.protocol !== 'https:' || siteOrigin.username || siteOrigin.password) {
    throw new Error('Invalid confirmation site origin')
  }
  return siteOrigin
}

export function confirmationCard(snapshot: Snapshot): RegistrationCard {
  return { ...snapshot, category: categories[snapshot.category] ?? 'অন্যান্য', registeredAt: new Date(snapshot.registeredAt) }
}

export async function renderConfirmationJpeg(env: ConfirmationEnv, snapshot: Snapshot): Promise<Blob> {
  const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_BROWSER_RUN_TOKEN: token, SITE_ORIGIN: origin } = env
  if (!account || !/^[0-9a-f]{32}$/i.test(account) || !token || !origin) {
    throw new Error('Confirmation renderer is not configured')
  }
  const siteOrigin = confirmationSiteOrigin(origin)
  const verifyUrl = new URL('/verify', siteOrigin)
  verifyUrl.searchParams.set('ref', snapshot.verificationReference)
  const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/browser-run/screenshot`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      html: cardHtml(confirmationCard(snapshot), verifyUrl),
      viewport: { width: 1080, height: 900 },
      screenshotOptions: { type: 'jpeg', quality: 93, fullPage: true },
      gotoOptions: { waitUntil: 'networkidle0' },
      actionTimeout: 15_000,
    }),
  })
  if (!response.ok) throw new Error('Browser Run card render failed')
  return response.blob()
}

export async function renderAndDeliverConfirmation(env: ConfirmationEnv, registrationRowId: number, snapshot: Snapshot) {
  const { SITE_ORIGIN: origin, SUPABASE_URL: base, SUPABASE_SERVICE_ROLE_KEY: key,
    RESEND_API_KEY: resend, RESEND_FROM_EMAIL: sender, CARD_DOWNLOAD_SECRET: downloadSecret } = env
  if (!origin || !base || !key || !resend || !sender || !downloadSecret) {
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
  }, { registrationRowId, card: confirmationCard(snapshot), jpeg: await renderConfirmationJpeg(env, snapshot), siteOrigin })
}
