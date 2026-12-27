import type { RegistrationCard } from '../../src/registrationCard'
import { createCardDownloadUrl } from './cardDownloadToken'

interface DeliveryEnv {
  SUPABASE_URL: string
  SUPABASE_SERVICE_ROLE_KEY: string
  RESEND_API_KEY: string
  RESEND_FROM_EMAIL: string
  CARD_DOWNLOAD_SECRET: string
}

interface DeliveryInput {
  registrationRowId: number
  card: RegistrationCard
  jpeg: Blob
  guestCards?: { filename: string; jpeg: Blob }[]
  siteOrigin: URL
  resendRequestId?: string
}

export type CardStorageEnv = Pick<DeliveryEnv, 'SUPABASE_URL' | 'SUPABASE_SERVICE_ROLE_KEY'>

function escape(value: string) {
  const replacements: Record<string, string> = {
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }
  return value.replace(/[&<>"']/g, character => replacements[character])
}

function confirmationHtml(card: RegistrationCard, url: URL, detailsUrl: URL) {
  const guestList = card.guests.map(guest =>
    `<li>${escape(guest.name)}</li>`,
  ).join('')
  return `<div lang="bn" style="font-family:sans-serif;color:#16382c">
    <h1>রজতজয়ন্তী ২০২৭ · নিবন্ধন নিশ্চিতকরণ</h1>
    <p>প্রিয় ${escape(card.fullName)}, চর ফকিরা উচ্চ বিদ্যালয়ের রজতজয়ন্তীতে নিবন্ধনের জন্য ধন্যবাদ।</p>
    <p>নিবন্ধন আইডি: <strong>${escape(card.id)}</strong></p>
    <p>নিবন্ধনের ধরন: ${escape(card.category)}${card.batch ? ` · ব্যাচ: ${escape(card.batch)}` : ''}</p>
    ${guestList ? `<h2>অতিথি</h2><ul>${guestList}</ul>` : ''}
    <p>সংযুক্ত JPEG প্রবেশপত্রগুলোতে আলাদা QR কোড রয়েছে।</p>
    <p><a href="${escape(url.href)}">মূল প্রবেশপত্র ডাউনলোড করুন</a></p>
    ${guestList ? `<p><a href="${escape(detailsUrl.href)}">অতিথিদের আলাদা প্রবেশপত্র দেখুন</a></p>` : ''}
    <p>${escape(card.committeeContact)}</p>
  </div>`
}

function toBase64(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer)
  const parts: string[] = []
  const blockSize = 24_576
  for (let offset = 0; offset < bytes.length; offset += blockSize) {
    parts.push(btoa(String.fromCharCode(...bytes.subarray(offset, offset + blockSize))))
  }
  return parts.join('')
}

async function validateJpeg(jpeg: Blob) {
  if (jpeg.type !== 'image/jpeg' || jpeg.size < 4 || jpeg.size > 10 * 1024 * 1024) {
    throw new Error('Invalid card delivery input')
  }
  const signature = new Uint8Array(await jpeg.slice(0, 3).arrayBuffer())
  if (signature[0] !== 255 || signature[1] !== 216 || signature[2] !== 255) {
    throw new Error('Invalid JPEG signature')
  }
}

function storageClient(env: CardStorageEnv) {
  const supabaseHeaders = {
    apikey: env.SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
  }
  return (path: string, options?: RequestInit) =>
    fetch(new URL(path, env.SUPABASE_URL), { ...options, headers: { ...supabaseHeaders, ...options?.headers } })
}

function cardPath(id: string) {
  if (!/^CFHS-SJ27-\d{6,}$/.test(id)) throw new Error('Invalid card ID')
  return `entry-passes-v3/${id}.jpg`
}

export async function fetchStoredRegistrationCard(env: CardStorageEnv, id: string, allowLegacy = false) {
  const path = cardPath(id)
  const supabase = storageClient(env)
  const prefix = '/storage/v1/object/authenticated/registration-cards/'
  const file = await supabase(prefix + path)
  if (allowLegacy && [400, 404].includes(file.status)) {
    for (const directory of ['entry-passes-v2/', 'entry-passes/']) {
      const previous = await supabase(prefix + directory + id + '.jpg')
      if (![400, 404].includes(previous.status)) return previous
    }
    return supabase(prefix + 'confirmations/' + id + '.jpg')
  }
  return file
}

export async function storeRegistrationCard(env: CardStorageEnv, rowId: number, id: string, jpeg: Blob) {
  await validateJpeg(jpeg)
  const supabase = storageClient(env)
  const objectPath = cardPath(id)
  const upload = await supabase(`/storage/v1/object/registration-cards/${objectPath}`, {
    method: 'POST',
    headers: { 'Content-Type': jpeg.type, 'x-upsert': 'true' },
    body: jpeg,
  })
  if (!upload.ok) throw new Error('Registration card storage failed')

  const cardRow = await supabase('/rest/v1/registration_cards?on_conflict=registration_id', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates' },
    body: JSON.stringify({ registration_id: rowId, object_path: objectPath, generated_at: new Date().toISOString() }),
  })
  if (!cardRow.ok) throw new Error('Registration card record failed')
}

// Inputs are assembled from a trusted registration snapshot and private storage.
export async function deliverRegistrationConfirmation(env: DeliveryEnv, input: DeliveryInput) {
  const { card, jpeg, siteOrigin, registrationRowId, resendRequestId } = input
  if (!Number.isSafeInteger(registrationRowId) || registrationRowId <= 0 || siteOrigin.protocol !== 'https:') {
    throw new Error('Invalid card delivery input')
  }
  const supabase = storageClient(env)
  const rowFilter = `registration_id=eq.${registrationRowId}`
  const state = await supabase(`/rest/v1/confirmation_emails?${rowFilter}&select=status,provider_message_id`)
  if (!state.ok) throw new Error('Confirmation email state unavailable')
  const [previous] = await state.json() as { status: string; provider_message_id: string | null }[]
  if (!resendRequestId && previous?.status === 'submitted') return previous.provider_message_id
  const downloadUrl = await createCardDownloadUrl(siteOrigin, card.id, env.CARD_DOWNLOAD_SECRET)
  const detailsUrl = await createCardDownloadUrl(siteOrigin, card.id, env.CARD_DOWNLOAD_SECRET, 'details')
  await storeRegistrationCard(env, registrationRowId, card.id, jpeg)
  const passes = [{ filename: card.id + '.jpg', jpeg }, ...(input.guestCards ?? [])]
  if (passes.reduce((size, pass) => size + pass.jpeg.size, 0) > 27 * 1024 * 1024) {
    throw new Error('Entry pass attachments exceed the email size limit')
  }
  const attachments = await Promise.all(passes.map(async pass => {
    await validateJpeg(pass.jpeg)
    return { filename: pass.filename, content: toBase64(await pass.jpeg.arrayBuffer()) }
  }))

  const writeJson = (path: string, value: unknown, prefer?: string, method = 'POST') =>
    supabase(path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(prefer ? { Prefer: prefer } : {}) },
      body: JSON.stringify(value),
    })

  const emailRow = await writeJson('/rest/v1/confirmation_emails?on_conflict=registration_id', {
    registration_id: registrationRowId,
  }, 'resolution=ignore-duplicates')
  if (!emailRow.ok) throw new Error('Confirmation email record failed')

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': resendRequestId ? `registration-resend/${resendRequestId}` : `registration-confirmation/${card.id}`,
    },
    body: JSON.stringify({
      from: env.RESEND_FROM_EMAIL,
      to: [card.email],
      subject: 'চর ফকিরা উচ্চ বিদ্যালয় রজতজয়ন্তী ২০২৭ - রেজিস্ট্রেশন নিশ্চিতকরণ',
      html: confirmationHtml(card, downloadUrl, detailsUrl),
      attachments,
    }),
  })
  const provider = response.ok ? await response.json() as { id?: string } : null
  const sent = Boolean(provider?.id)
  const now = new Date().toISOString()
  const log = await writeJson(`/rest/v1/confirmation_emails?${rowFilter}${resendRequestId && sent ? '' : '&status=neq.submitted'}`, {
    status: sent ? 'submitted' : 'failed',
    provider_message_id: provider?.id ?? null,
    last_attempt_at: now,
    submitted_at: sent ? now : null,
  }, undefined, 'PATCH')
  if (!log.ok || !sent) throw new Error('Confirmation email submission failed')
  return provider?.id
}
