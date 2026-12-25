interface VerifyContext {
  request: Request
  env: { SUPABASE_URL?: string; SUPABASE_SERVICE_ROLE_KEY?: string }
}

const referencePattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const paymentStates = new Set(['submitted', 'unverified', 'verified', 'rejected'])

function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' },
  })
}

export async function onRequestPost({ request, env }: VerifyContext) {
  const { SUPABASE_URL: base, SUPABASE_SERVICE_ROLE_KEY: key } = env
  const reference = await request.text().catch(() => '')
  if (!referencePattern.test(reference)) {
    return json({ message: 'যাচাইয়ের রেফারেন্সটি সঠিক নয়।' }, 400)
  }
  if (!base || !key) return json({ message: 'যাচাই সেবা এখন চালু নেই।' }, 503)

  try {
    const response = await fetch(new URL('/rest/v1/rpc/verify_registration', base), {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_reference: reference }),
    })
    if (!response.ok) throw new Error('Verification lookup failed')
    const result = await response.json() as { registrationId: string; paymentStatus: string } | null
    if (result === null) return json({ message: 'এই রেফারেন্সে কোনো রেজিস্ট্রেশন পাওয়া যায়নি।' }, 404)
    if (!/^CFHS-SJ27-\d{6,}$/.test(result.registrationId) || !paymentStates.has(result.paymentStatus)) {
      throw new Error('Invalid verification response')
    }
    return json({ registrationId: result.registrationId, paymentStatus: result.paymentStatus })
  } catch {
    return json({ message: 'এখন যাচাই করা যাচ্ছে না। পরে আবার চেষ্টা করুন।' }, 503)
  }
}
