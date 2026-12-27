import { publicCardSnapshot } from '../../_lib/renderConfirmation'
import type { Snapshot } from '../../_lib/renderConfirmation'
import { verifyCardDownloadUrl } from '../../_lib/cardDownloadToken'
import { limitBucket } from './lookup'

type Env = {
  SUPABASE_URL?: string; SUPABASE_SERVICE_ROLE_KEY?: string; CARD_DOWNLOAD_SECRET?: string
}
type Registration = {
  registration_code: string; idempotency_key: string; mobile_e164: string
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
  if (!base || !key) return json({ message: 'বিস্তারিত দেখার সেবা এখন চালু নেই।' }, 503)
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
    const card = await result.json() as Snapshot | null
    if (!card) return json({ message: 'রেজিস্ট্রেশনের কার্ড পাওয়া যায়নি।' }, 404)
    return json({ card: publicCardSnapshot(card), mobile: row.mobile_e164 })
  }
  try {
    const fields = await readFields(request)
    if (!fields) return json({ message: 'সঠিক তথ্য দিন।' }, 400)
    const token = fields.get('token')
    if (token) {
      if (!secret || secret.length < 32) return json({ message: 'লিংকটি এখন খোলা যাচ্ছে না।' }, 503)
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
    const code = fields.get('code') ?? ''
    if (!/^\+8801[3-9]\d{8}$/.test(phone) || !/^CFHS-SJ27-\d{6,16}$/.test(code)) {
      return json({ message: 'সার্চ থেকে একটি রেজিস্ট্রেশন বেছে নিন।' }, 400)
    }
    const limit = await fetch(new URL('/rest/v1/rpc/search_phone_registration_summary', base), {
      method: 'POST', headers,
      body: JSON.stringify({ p_phone: phone, p_bucket: await limitBucket(request, key, 'registration-card-preview') }),
    })
    if (!limit.ok) throw new Error('Rate limit unavailable')
    if ((await limit.json() as { limited?: boolean }).limited) {
      return json({ message: 'অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।' }, 429)
    }
    const [row] = await registrations(new URLSearchParams({
      select: 'registration_code,idempotency_key,mobile_e164',
      mobile_e164: `eq.${phone}`, registration_code: `eq.${code}`,
    }))
    return row ? await details(row) : json({ message: 'এই নম্বরে রেজিস্ট্রেশন পাওয়া যায়নি।' }, 404)
  } catch {
    return json({ message: 'বিস্তারিত এখন পাওয়া যাচ্ছে না। পরে আবার চেষ্টা করুন।' }, 503)
  }
}
