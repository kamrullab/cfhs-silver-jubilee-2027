import { createCardDownloadUrl, verifyCardDownloadUrl } from '../../_lib/cardDownloadToken'
import { limitBucket } from './lookup'

type Env = {
  SUPABASE_URL?: string; SUPABASE_SERVICE_ROLE_KEY?: string; CARD_DOWNLOAD_SECRET?: string
  RESEND_API_KEY?: string; RESEND_FROM_EMAIL?: string
}
type Registration = {
  registration_code: string; idempotency_key: string; mobile_e164: string; email: string
  payments?: { transaction_id: string | null } | null
}

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' } })
}

async function readFields(request: Request) {
  const reader = request.body?.getReader()
  if (!reader) return null
  const decoder = new TextDecoder()
  let value = '', size = 0
  try {
    while (true) {
      const chunk = await reader.read()
      if (chunk.done) return new URLSearchParams(value + decoder.decode())
      size += chunk.value.length
      if (size > 2048) { await reader.cancel(); return null }
      value += decoder.decode(chunk.value, { stream: true })
    }
  } finally { reader.releaseLock() }
}

export async function onRequestPost({ request, env }: { request: Request; env: Env }) {
  const origin = new URL(request.url)
  if (request.headers.get('Origin') !== origin.origin) return json({}, 403)
  const { SUPABASE_URL: base, SUPABASE_SERVICE_ROLE_KEY: key, CARD_DOWNLOAD_SECRET: secret } = env
  if (!base || !key || !secret || secret.length < 32) return json({ message: 'বিস্তারিত দেখার সেবা এখন চালু নেই।' }, 503)
  const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }
  async function registrations(query: URLSearchParams) {
    const response = await fetch(new URL(`/rest/v1/registrations?${query}`, base), { headers })
    if (!response.ok) throw new Error('Registration query failed')
    return response.json() as Promise<Registration[]>
  }
  async function details(row: Registration) {
    const result = await fetch(new URL('/rest/v1/rpc/registration_card_snapshot', base), {
      headers, method: 'POST', body: JSON.stringify({ p_key: row.idempotency_key }),
    })
    if (!result.ok) throw new Error('Snapshot unavailable')
    const card = await result.json()
    if (!card) return json({ message: 'রেজিস্ট্রেশনের কার্ড পাওয়া যায়নি।' }, 404)
    return json({ card, mobile: row.mobile_e164 })
  }
  try {
    const fields = await readFields(request)
    if (!fields) return json({ message: 'সঠিক তথ্য দিন।' }, 400)
    const token = fields.get('token')
    if (token) {
      const url = new URL(origin)
      url.search = token
      const id = await verifyCardDownloadUrl(url, secret, 'details')
      if (!id) return json({ message: 'ব্যক্তিগত লিংকটির মেয়াদ শেষ হয়েছে অথবা লিংকটি সঠিক নয়।' }, 403)
      const [row] = await registrations(new URLSearchParams({
        select: 'registration_code,idempotency_key,mobile_e164', registration_code: `eq.${id}`,
      }))
      return row ? await details(row) : json({ message: 'রেজিস্ট্রেশন পাওয়া যায়নি।' }, 404)
    }

    const phone = fields.get('phone') ?? ''
    const email = (fields.get('email') ?? '').trim().toLowerCase()
    const serial = fields.get('serial')
    const transaction = (fields.get('transaction') ?? '').trim()
    if (!/^\+8801[3-9]\d{8}$/.test(phone) || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      || (serial !== null && !/^\d{3}$/.test(serial)) || (transaction && (transaction.length < 8 || transaction.length > 128))) {
      return json({ message: 'রেজিস্ট্রেশনের মোবাইল নম্বর ও ইমেইল মিলিয়ে দিন।' }, 400)
    }
    if (!transaction && (!env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL)) {
      return json({ message: 'ইমেইল লিংক পাঠানো এখন চালু নেই। লেনদেন আইডি দিয়ে চেষ্টা করুন অথবা আয়োজকদের সঙ্গে যোগাযোগ করুন।' }, 503)
    }
    const limit = await fetch(new URL('/rest/v1/rpc/search_phone_registration_summary', base), {
      method: 'POST', headers,
      body: JSON.stringify({ p_phone: phone, p_bucket: await limitBucket(request, key, 'private-registration') }),
    })
    if (!limit.ok) throw new Error('Rate limit unavailable')
    if ((await limit.json() as { limited?: boolean }).limited) return json({ message: 'অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।' }, 429)
    const query = new URLSearchParams({
      select: 'registration_code,idempotency_key,mobile_e164,email,payments(transaction_id)',
      mobile_e164: `eq.${phone}`, order: 'created_at.desc,id.desc', limit: '50',
    })
    if (serial) query.set('registration_code', `like.*${serial}`)
    const matches = (await registrations(query)).filter(row => row.email.toLowerCase() === email)
    if (transaction) {
      const row = matches.find(item => item.payments?.transaction_id?.trim().toUpperCase() === transaction.toUpperCase())
      if (!row) return json({ message: 'দেওয়া তথ্য দিয়ে রেজিস্ট্রেশন খোলা যায়নি।' }, 403)
      return await details(row)
    }
    if (matches.length) {
      const links = await Promise.all(matches.map(async row =>
        `${row.registration_code}: ${await createCardDownloadUrl(origin, row.registration_code, secret, 'details')}`))
      const sent = await fetch('https://api.resend.com/emails', {
        method: 'POST', signal: AbortSignal.timeout(5000),
        headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: env.RESEND_FROM_EMAIL, to: [matches[0].email],
          subject: 'রজতজয়ন্তী ২০২৭ · রেজিস্ট্রেশনের ব্যক্তিগত লিংক',
          text: ['রেজিস্ট্রেশনের বিস্তারিত ও কার্ড দেখতে নিচের ব্যক্তিগত লিংক ব্যবহার করুন। লিংক সাত দিন কার্যকর।', ...links].join('\n\n'),
        }),
      })
      if (!sent.ok) throw new Error('Email unavailable')
    }
    return json({ message: 'তথ্য মিললে রেজিস্ট্রেশনের ব্যক্তিগত লিংক ইমেইলে পৌঁছাবে।' })
  } catch {
    return json({ message: 'বিস্তারিত এখন পাওয়া যাচ্ছে না। পরে আবার চেষ্টা করুন।' }, 503)
  }
}
