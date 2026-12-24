import { deliverRegistrationConfirmation, fetchStoredRegistrationCard, storeRegistrationCard } from './confirmationDelivery'
import { confirmationCard, confirmationSiteOrigin, renderConfirmationJpeg } from './renderConfirmation'
import type { ConfirmationEnv, Snapshot } from './renderConfirmation'

export class CardActionError extends Error {
  constructor(message: string, readonly status: number) { super(message) }
}

type AdminEnv = ConfirmationEnv & { SUPABASE_URL: string; SUPABASE_SERVICE_ROLE_KEY: string }

export async function runAdminCardAction(env: AdminEnv, actor: string, id: number, action: 'regenerate' | 'resend', requestId: string) {
  const { SITE_ORIGIN: origin, RESEND_FROM_EMAIL: from, RESEND_API_KEY: resend, CARD_DOWNLOAD_SECRET: secret } = env
  if (action === 'regenerate' && (!origin || !env.CLOUDFLARE_ACCOUNT_ID || !env.CLOUDFLARE_BROWSER_RUN_TOKEN)
    || action === 'resend' && (!origin || !from || !resend || !secret || secret.length < 32)) {
    throw new CardActionError('এই কাজের জন্য প্রয়োজনীয় সার্ভার সেটিংস এখনো যোগ করা হয়নি।', 503)
  }
  async function rpc<T>(method: string, args: object) {
    const response = await fetch(new URL(`/rest/v1/rpc/${method}`, env.SUPABASE_URL), {
      method: 'POST',
      headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
    })
    if (!response.ok) {
      const error = await response.json() as { message?: string }
      if (error.message === 'card_forbidden') throw new CardActionError('এই কাজের অনুমতি নেই।', 403)
      if (error.message === 'card_registration_missing') throw new CardActionError('নিবন্ধন পাওয়া যায়নি।', 404)
      if (error.message === 'card_busy') throw new CardActionError('এই নিবন্ধনে আরেকটি কাজ চলছে অথবা সদ্য শেষ হয়েছে। কিছুক্ষণ অপেক্ষা করুন।', 409)
      throw new Error('Card action RPC failed')
    }
    const text = await response.text()
    return (text ? JSON.parse(text) : null) as T
  }

  const claim = await rpc<{ state: string; submissionKey?: string }>('begin_admin_card_action', {
    p_actor: actor, p_id: id, p_action: action, p_request: requestId,
  })
  if (claim.state === 'completed') return
  if (claim.state !== 'claimed' || !claim.submissionKey) {
    throw new CardActionError('এই অনুরোধটি আগে শুরু হয়েছে। বিস্তারিত লোড করে অবস্থা দেখুন।', 409)
  }

  let success = false
  let providerId: string | null = null
  try {
    const snapshot = await rpc<Snapshot | null>('registration_card_snapshot', { p_key: claim.submissionKey })
    if (!snapshot) throw new Error('Registration snapshot unavailable')
    if (action === 'regenerate') {
      await storeRegistrationCard(env, id, snapshot.id, await renderConfirmationJpeg(env, snapshot))
    } else {
      const stored = await fetchStoredRegistrationCard(env, snapshot.id)
      if (!stored.ok) throw new CardActionError('সংরক্ষিত কার্ড পাওয়া যায়নি। আগে কার্ড পুনরায় তৈরি করুন।', 409)
      providerId = await deliverRegistrationConfirmation({
        ...env, RESEND_FROM_EMAIL: from!, RESEND_API_KEY: resend!, CARD_DOWNLOAD_SECRET: secret!,
      }, {
        registrationRowId: id, card: confirmationCard(snapshot), jpeg: await stored.blob(),
        siteOrigin: confirmationSiteOrigin(origin!), resendRequestId: requestId,
      }) ?? null
    }
    success = true
  } finally {
    await rpc('finish_admin_card_action', { p_request: requestId, p_success: success, p_provider_id: providerId })
  }
}
