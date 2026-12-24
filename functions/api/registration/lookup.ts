import { createCardDownloadUrl } from '../../_lib/cardDownloadToken'

interface LookupEnv {
  SUPABASE_URL?: string
  SUPABASE_ANON_KEY?: string
  SUPABASE_SERVICE_ROLE_KEY?: string
  CARD_DOWNLOAD_SECRET?: string
  SITE_ORIGIN?: string
}

interface Context {
  request: Request
  env: LookupEnv
}

const bangladeshMobile = /^\+8801[3-9]\d{8}$/

function json(payload: unknown, status = 200) {
  return Response.json(payload, { status, headers: { 'Cache-Control': 'no-store' } })
}

function normalizePhone(value: unknown) {
  if (typeof value !== 'string' || value.length > 24) return null
  const digits = value.trim().replace(/[০-৯]/g, digit => String(digit.charCodeAt(0) - 2534))
  const phone = digits.startsWith('01') ? `+88${digits}` : digits
  return bangladeshMobile.test(phone) ? phone : null
}

async function smallJson(request: Request): Promise<Record<string, unknown> | null> {
  if (!request.body || !request.headers.get('Content-Type')?.startsWith('application/json')) return null
  const reader = request.body.getReader()
  const decoder = new TextDecoder()
  let body = ''
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > 4096) {
        await reader.cancel().catch(() => {})
        return null
      }
      body += decoder.decode(value, { stream: true })
    }
    const parsed: unknown = JSON.parse(body + decoder.decode())
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed as Record<string, unknown> : null
  } catch {
    return null
  } finally {
    reader.releaseLock()
  }
}

export async function onRequestPost({ request, env }: Context) {
  const { SUPABASE_URL: base, SUPABASE_ANON_KEY: anon, SUPABASE_SERVICE_ROLE_KEY: service } = env
  if (!base || !anon || !service) return json({ message: 'মোবাইল যাচাই সেবা এখন চালু নেই।' }, 503)

  const data = await smallJson(request)
  const phone = normalizePhone(data?.phone)
  if (!phone || !data) return json({ message: 'সঠিক বাংলাদেশি মোবাইল নম্বর দিন।' }, 400)
  const headers = { apikey: anon, 'Content-Type': 'application/json' }

  try {
    if (data.action === 'send') {
      if (typeof data.captchaToken !== 'string' || !data.captchaToken || data.captchaToken.length > 2048) {
        return json({ message: 'নিরাপত্তা যাচাই সম্পন্ন করুন।' }, 400)
      }
      const response = await fetch(new URL('/auth/v1/otp', base), {
        method: 'POST', headers,
        body: JSON.stringify({
          phone, channel: 'sms', create_user: true,
          gotrue_meta_security: { captcha_token: data.captchaToken },
        }),
      })
      if (response.status === 429) return json({ message: 'নতুন কোড চাওয়ার আগে কিছুক্ষণ অপেক্ষা করুন।' }, 429)
      if (!response.ok) return json({ message: 'কোড পাঠানো যায়নি। পরে আবার চেষ্টা করুন।' }, 503)
      return json({ sent: true })
    }

    if (data.action !== 'verify' || typeof data.code !== 'string' || !/^\d{6}$/.test(data.code)) {
      return json({ message: 'এসএমএসে পাওয়া ছয় সংখ্যার কোডটি দিন।' }, 400)
    }

    const verification = await fetch(new URL('/auth/v1/verify', base), {
      method: 'POST', headers,
      body: JSON.stringify({ phone, token: data.code, type: 'sms' }),
    })
    if (verification.status === 429) return json({ message: 'কিছুক্ষণ অপেক্ষা করে আবার চেষ্টা করুন।' }, 429)
    if (!verification.ok) {
      if (verification.status >= 500) throw new Error('SMS verification unavailable')
      return json({ message: 'কোডটি সঠিক নয় অথবা মেয়াদ শেষ হয়েছে।' }, 401)
    }
    const verified = await verification.json() as { user?: { phone?: string; phone_confirmed_at?: string } }
    const verifiedPhone = verified.user?.phone
    if (!verifiedPhone || !verified.user?.phone_confirmed_at
      || `+${verifiedPhone.replace(/^\+/, '')}` !== phone) {
      return json({ message: 'মোবাইল নম্বরটি যাচাই করা যায়নি।' }, 401)
    }

    const listing = await fetch(new URL('/rest/v1/rpc/registrations_for_verified_phone', base), {
      method: 'POST',
      headers: { apikey: service, Authorization: `Bearer ${service}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_phone: phone }),
    })
    if (!listing.ok) throw new Error('Registration history unavailable')
    const rows = await listing.json() as {
      registrationId: string; name: string; batch: number | null; createdAt: string
      guestCount: number; totalMinor: number; paymentStatus: string; hasCard: boolean
    }[]
    const origin = env.SITE_ORIGIN ? new URL(env.SITE_ORIGIN) : undefined
    const secret = env.CARD_DOWNLOAD_SECRET
    const registrations = await Promise.all(rows.map(async ({ hasCard, ...row }) => ({
      ...row,
      downloadUrl: hasCard && origin?.protocol === 'https:' && secret && secret.length >= 32
        ? (await createCardDownloadUrl(origin, row.registrationId, secret)).href : null,
    })))
    return json({ registrations })
  } catch {
    return json({ message: 'নিবন্ধনের তথ্য এখন পাওয়া যাচ্ছে না। পরে আবার চেষ্টা করুন।' }, 503)
  }
}
