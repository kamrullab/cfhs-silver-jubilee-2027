import { processConfirmationJob } from '../../_lib/confirmationJobs'
import type { ConfirmationEnv, Snapshot } from '../../_lib/renderConfirmation'

interface Env extends ConfirmationEnv {
  SUPABASE_URL?: string
  SUPABASE_SERVICE_ROLE_KEY?: string
  TURNSTILE_SECRET_KEY?: string
}

const maxImage = 5 * 1024 * 1024
const maxBody = maxImage + 64 * 1024
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

class SubmissionError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message)
  }
}

function json(data: unknown, status: number) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
}

async function readForm(request: Request) {
  if (!request.headers.get('content-type')?.startsWith('multipart/form-data;') || !request.body) {
    throw new SubmissionError('ফর্মের তথ্য সঠিকভাবে পাঠান।')
  }
  const reader = request.body.getReader()
  const chunks: Uint8Array<ArrayBuffer>[] = []
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > maxBody) {
        await reader.cancel().catch(() => {})
        throw new SubmissionError('পেমেন্টের ছবিটি ৫ এমবির মধ্যে রাখুন।', 413)
      }
      chunks.push(new Uint8Array(value))
    }
    return await new Response(new Blob(chunks), {
      headers: { 'Content-Type': request.headers.get('content-type')! },
    }).formData()
  } catch (error) {
    if (error instanceof SubmissionError) throw error
    throw new SubmissionError('ফর্মের তথ্য পড়া যায়নি।')
  } finally {
    reader.releaseLock()
  }
}

function field(form: FormData, name: string, limit: number) {
  const value = form.get(name)
  if (typeof value !== 'string' || !value.trim() || value.length > limit) {
    throw new SubmissionError('ফর্মের প্রয়োজনীয় তথ্য সঠিকভাবে পূরণ করুন।')
  }
  return value.trim()
}

function readPayload(form: FormData) {
  let data
  try {
    data = JSON.parse(field(form, 'registration', 48 * 1024))
  } catch {
    throw new SubmissionError('রেজিস্ট্রেশনের তথ্য সঠিকভাবে পূরণ করুন।')
  }
  const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value)

  if (!isRecord(data) || !isRecord(data.person) || !isRecord(data.payment)
    || !Array.isArray(data.guests) || !data.guests.every(isRecord)
    || !Array.isArray(data.contributions) || !data.contributions.every(isRecord)) {
    throw new SubmissionError('রেজিস্ট্রেশনের তথ্য সঠিকভাবে পূরণ করুন।')
  }
  const { method_code, sender_reference, transaction_id } = data.payment
  if (typeof method_code !== 'string' || typeof sender_reference !== 'string'
    || !sender_reference.trim() || sender_reference.length > 160
    || (transaction_id != null && (typeof transaction_id !== 'string' || transaction_id.length > 128))) {
    throw new SubmissionError('পেমেন্টের তথ্য সঠিকভাবে পূরণ করুন।')
  }
  return {
    person: data.person,
    guests: data.guests.map(guest => ({ ...guest, relationship: guest.relationship ?? '' })),
    contributions: data.contributions,
    payment: { method_code, sender_reference, transaction_id: transaction_id?.trim() || null },
  }
}

async function imageType(file: File) {
  if (file.size > maxImage) throw new SubmissionError('পেমেন্টের ছবিটি ৫ এমবির মধ্যে রাখুন।', 413)
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  const matches = (offset: number, signature: number[]) =>
    signature.every((byte, index) => bytes[offset + index] === byte)

  if (file.type === 'image/jpeg' && matches(0, [255, 216, 255])) return 'jpg'
  if (file.type === 'image/png' && matches(0, [137, 80, 78, 71, 13, 10, 26, 10])) return 'png'
  if (file.type === 'image/webp' && matches(0, [82, 73, 70, 70]) && matches(8, [87, 69, 66, 80])) return 'webp'
  throw new SubmissionError('পেমেন্টের ছবি JPG, PNG অথবা WebP হতে হবে।')
}

async function verifyChallenge(secret: string, token: string) {
  const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: new URLSearchParams({ secret, response: token }),
  })
  if (!response.ok) throw new Error('Turnstile unavailable')
  const result = await response.json() as { success?: boolean; action?: string }
  if (!result.success || result.action !== 'registration') {
    throw new SubmissionError('নিরাপত্তা যাচাই সম্পন্ন করুন এবং আবার চেষ্টা করুন।', 403)
  }
}

export async function onRequestPost({ request, env, waitUntil }: {
  request: Request
  env: Env
  waitUntil: (work: Promise<unknown>) => void
}) {
  const { SUPABASE_URL: base, SUPABASE_SERVICE_ROLE_KEY: key, TURNSTILE_SECRET_KEY: secret } = env
  if (!base || !key || !secret) return json({ message: 'রেজিস্ট্রেশন সেবা এখনো চালু হয়নি।' }, 503)
  const headers = { apikey: key, Authorization: `Bearer ${key}` }

  try {
    const form = await readForm(request)
    const submissionKey = field(form, 'idempotency_key', 36).toLowerCase()
    if (!uuid.test(submissionKey)) throw new SubmissionError('রেজিস্ট্রেশন ফর্মটি আবার খুলুন।')
    const data = readPayload(form)
    const screenshot = form.get('screenshot')
    if (typeof screenshot === 'string') throw new SubmissionError('পেমেন্টের ছবি আবার যুক্ত করুন।')
    const file = screenshot?.size ? screenshot : null
    if (!file && !data.payment.transaction_id) {
      throw new SubmissionError('লেনদেন আইডি অথবা পেমেন্টের ছবি দিন।')
    }
    const extension = file ? await imageType(file) : null
    await verifyChallenge(secret, field(form, 'turnstile_token', 2048))

    let screenshotPath: string | null = null
    if (file && extension) {
      const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
      const fingerprint = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
      screenshotPath = `submissions/${submissionKey}/${fingerprint}.${extension}`
      const upload = await fetch(new URL(`/storage/v1/object/payment-evidence/${screenshotPath}`, base), {
        method: 'POST',
        headers: { ...headers, 'Content-Type': file.type, 'x-upsert': 'true' },
        body: file,
      })
      if (!upload.ok) throw new Error('Evidence upload failed')
    }

    const response = await fetch(new URL('/rest/v1/rpc/submit_registration', base), {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        p_key: submissionKey, p_person: data.person, p_guests: data.guests,
        p_contributions: data.contributions, p_payment: { ...data.payment, screenshot_path: screenshotPath },
      }),
    })
    if (!response.ok) {
      const error = await response.json() as { code?: string; message?: string }
      if (error.message === 'registration_closed') {
        throw new SubmissionError('এখন রেজিস্ট্রেশন বন্ধ আছে।', 409)
      }
      if (error.message === 'batch_year_invalid' || error.message === 'batch_required') {
        throw new SubmissionError('পাসের সাল চার অঙ্কে লিখুন (১৯০০–২০২৭)।')
      }
      if (error.code === '23505' && error.message?.includes('payments_transaction_idx')) {
        throw new SubmissionError('এই লেনদেন আইডি আগে ব্যবহার করা হয়েছে।', 409)
      }
      if (error.code?.startsWith('22') || error.code?.startsWith('23') || error.code === 'P0001') {
        throw new SubmissionError('রেজিস্ট্রেশন বা পেমেন্টের তথ্য আবার যাচাই করুন।')
      }
      throw new Error('Registration transaction failed')
    }
    const registrationId: unknown = await response.json()
    if (typeof registrationId !== 'string' || !/^CFHS-SJ27-\d{6,}$/.test(registrationId)) {
      throw new Error('Invalid registration response')
    }
    const snapshot = await fetch(new URL('/rest/v1/rpc/registration_card_snapshot', base), {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_key: submissionKey }),
    })
    const card = snapshot.ok ? await snapshot.json().catch(() => null) as Snapshot | null : null
    waitUntil(processConfirmationJob(env, submissionKey, card ?? undefined).catch(() => {
      console.error('Registration confirmation queue could not be processed')
    }))
    const accessLink = env.CARD_DOWNLOAD_SECRET && env.CARD_DOWNLOAD_SECRET.length >= 32
      ? await createCardDownloadUrl(new URL(request.url), registrationId, env.CARD_DOWNLOAD_SECRET, 'details')
        .then(url => url.pathname + url.hash).catch(() => undefined)
      : undefined
    return json({ registrationId, card, accessLink }, 200)
  } catch (error) {
    if (error instanceof SubmissionError) return json({ message: error.message }, error.status)
    return json({ message: 'রেজিস্ট্রেশন জমা দেওয়া যায়নি। একই ফর্ম থেকে আবার চেষ্টা করুন।' }, 503)
  }
}
import { createCardDownloadUrl } from '../../_lib/cardDownloadToken'
