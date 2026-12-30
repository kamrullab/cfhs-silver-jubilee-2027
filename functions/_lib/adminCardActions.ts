import { deliverRegistrationConfirmation, storeRegistrationCard } from './confirmationDelivery'
import { confirmationCard, confirmationSiteOrigin, publicCardSnapshot, renderConfirmationJpeg, renderConfirmationPasses } from './renderConfirmation'
import { entryPassFilename, guestEntryPass } from '../../src/entryPass'
import type { ConfirmationEnv, Snapshot } from './renderConfirmation'

export class CardActionError extends Error {
  constructor(message: string, readonly status: number) { super(message) }
}

type AdminEnv = ConfirmationEnv & { SUPABASE_URL: string; SUPABASE_SERVICE_ROLE_KEY: string }

export async function runAdminCardAction(env: AdminEnv, actor: string, id: number, action: 'regenerate' | 'resend', requestId: string, browserJpeg?: Blob, emailImages?: Blob[]) {
  const { SITE_ORIGIN: origin, RESEND_FROM_EMAIL: from, RESEND_API_KEY: resend, CARD_DOWNLOAD_SECRET: secret } = env
  if (action === 'resend' && (!from || !resend)) {
    throw new CardActionError('ইমেইল পাঠাতে Resend API কী ও যাচাইকৃত প্রেরকের ঠিকানা যোগ করুন।', 503)
  }
  if (!browserJpeg && !emailImages && (!env.CLOUDFLARE_ACCOUNT_ID || !env.CLOUDFLARE_BROWSER_RUN_TOKEN)) {
    throw new CardActionError('ইমেইলের কার্ড তৈরি করতে Browser Run ও সাইটের ঠিকানা সেট করুন।', 503)
  }
  if (action === 'resend' && (!secret || secret.length < 32)) {
    throw new CardActionError('ইমেইলের কার্ড লিংক তৈরি করতে কার্ড ডাউনলোডের সেটিংস যোগ করুন।', 503)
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
      await storeRegistrationCard(env, id, snapshot.id, browserJpeg ?? await renderConfirmationJpeg(env, snapshot))
    } else {
      const card = publicCardSnapshot(snapshot)
      if (emailImages && emailImages.length !== 1 + card.guests.length) {
        throw new CardActionError('কার্ডের তালিকা পরিবর্তন হয়েছে। আবার চেষ্টা করুন।', 409)
      }
      const images = emailImages ? {
        jpeg: emailImages[0],
        guestCards: emailImages.slice(1).map((jpeg, index) => ({
          jpeg, filename: entryPassFilename(guestEntryPass(card, index)) + '.jpg',
        })),
      } : await renderConfirmationPasses(env, snapshot)
      providerId = await deliverRegistrationConfirmation({
        ...env, RESEND_FROM_EMAIL: from!, RESEND_API_KEY: resend!, CARD_DOWNLOAD_SECRET: secret!,
      }, {
        registrationRowId: id, card: confirmationCard(snapshot), ...images,
        siteOrigin: confirmationSiteOrigin(origin), resendRequestId: requestId,
      }) ?? null
    }
    success = true
  } finally {
    await rpc('finish_admin_card_action', { p_request: requestId, p_success: success, p_provider_id: providerId })
  }
}
