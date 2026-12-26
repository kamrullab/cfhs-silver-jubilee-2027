interface Context {
  request: Request
  env: { SUPABASE_URL?: string; SUPABASE_SERVICE_ROLE_KEY?: string }
}

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
}

async function readPhone(request: Request) {
  if (!request.body || !request.headers.get('Content-Type')?.startsWith('text/plain')) return null
  const reader = request.body.getReader()
  const decoder = new TextDecoder()
  let body = '', size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > 96) { await reader.cancel().catch(() => {}); return null }
      body += decoder.decode(value, { stream: true })
    }
    const digits = (body + decoder.decode()).trim().replace(/[০-৯]/g, digit => String(digit.charCodeAt(0) - 2534))
    const phone = digits.startsWith('01') ? `+88${digits}` : digits
    return /^\+8801[3-9]\d{8}$/.test(phone) ? phone : null
  } catch { return null }
  finally { reader.releaseLock() }
}

export async function limitBucket(request: Request, secret: string, scope = 'phone-search') {
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const ip = request.headers.get('CF-Connecting-IP') ?? 'default'
  const digest = await crypto.subtle.sign('HMAC', key, encoder.encode(`${scope}:${ip}`))
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
}

export async function onRequestPost({ request, env }: Context) {
  const phone = await readPhone(request)
  if (!phone) return json({ message: 'সঠিক বাংলাদেশি মোবাইল নম্বর দিন।' }, 400)
  const { SUPABASE_URL: base, SUPABASE_SERVICE_ROLE_KEY: key } = env
  if (!base || !key) return json({ message: 'রেজিস্ট্রেশন অনুসন্ধান সেবা এখনো চালু হয়নি।' }, 503)
  try {
    const response = await fetch(new URL('/rest/v1/rpc/search_phone_registration_summary', base), {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_phone: phone, p_bucket: await limitBucket(request, key) }),
    })
    if (!response.ok) throw new Error('Search unavailable')
    const result = await response.json() as { limited?: boolean; registrations?: { reference: string }[] }
    if (result.limited) return json({ message: 'অনেকবার অনুসন্ধান করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।' }, 429)
    if (!Array.isArray(result.registrations)) throw new Error('Invalid search response')
    return json({ registrations: result.registrations.map(row => ({ reference: row.reference })) })
  } catch {
    return json({ message: 'রেজিস্ট্রেশনের তথ্য এখন পাওয়া যাচ্ছে না। পরে আবার চেষ্টা করুন।' }, 503)
  }
}
