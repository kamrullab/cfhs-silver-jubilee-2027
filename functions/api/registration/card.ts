import { verifyCardDownloadUrl } from '../../_lib/cardDownloadToken'

interface Context {
  request: Request
  env: {
    SUPABASE_URL?: string
    SUPABASE_SERVICE_ROLE_KEY?: string
    CARD_DOWNLOAD_SECRET?: string
  }
}

const privacyHeaders = {
  'Cache-Control': 'private, no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
}

function error(message: string, status: number) {
  return new Response(message, {
    status,
    headers: { ...privacyHeaders, 'Content-Type': 'text/plain; charset=utf-8' },
  })
}

export async function onRequestGet({ request, env }: Context) {
  const { SUPABASE_URL: base, SUPABASE_SERVICE_ROLE_KEY: key, CARD_DOWNLOAD_SECRET: secret } = env
  if (!base || !key || !secret || secret.length < 32) {
    return error('কার্ড ডাউনলোড সেবা এখন চালু নেই।', 503)
  }

  try {
    const id = await verifyCardDownloadUrl(new URL(request.url), secret)
    if (!id) return error('কার্ড ডাউনলোডের লিংকটি সঠিক নয় অথবা এর মেয়াদ শেষ হয়েছে।', 403)

    const file = await fetch(new URL(`/storage/v1/object/authenticated/registration-cards/confirmations/${id}.jpg`, base), {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    })
    if (file.status === 404) return error('রেজিস্ট্রেশন কার্ডটি পাওয়া যায়নি।', 404)
    if (!file.ok || !file.body || file.headers.get('Content-Type')?.split(';')[0] !== 'image/jpeg') {
      throw new Error('Card storage fetch failed')
    }

    return new Response(file.body, {
      headers: {
        ...privacyHeaders,
        'Content-Type': 'image/jpeg',
        'Content-Disposition': `attachment; filename="${id}.jpg"`,
      },
    })
  } catch {
    return error('কার্ডটি এখন ডাউনলোড করা যাচ্ছে না। পরে আবার চেষ্টা করুন।', 503)
  }
}
