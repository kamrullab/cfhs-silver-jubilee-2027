import { renderAndDeliverConfirmation } from './renderConfirmation'
import type { ConfirmationEnv, Snapshot } from './renderConfirmation'

export async function processConfirmationJob(env: ConfirmationEnv, submissionKey?: string, snapshot?: Snapshot) {
  const { SUPABASE_URL: base, SUPABASE_SERVICE_ROLE_KEY: key } = env
  if (!base || !key || !env.CLOUDFLARE_ACCOUNT_ID || !env.CLOUDFLARE_BROWSER_RUN_TOKEN
    || !env.SITE_ORIGIN || !env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL || !env.CARD_DOWNLOAD_SECRET) {
    throw new Error('Confirmation services are not configured')
  }

  async function rpc<T>(name: string, args: object) {
    const response = await fetch(new URL(`/rest/v1/rpc/${name}`, base), {
      method: 'POST',
      headers: { apikey: key!, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
    })
    if (!response.ok) throw new Error('Confirmation queue request failed')
    const body = await response.text()
    return (body ? JSON.parse(body) : null) as T
  }

  const [job] = await rpc<{ registration_id: number; lease_id: string; submission_key: string }[]>(
    'claim_confirmation_job', { p_key: submissionKey ?? null },
  )
  if (!job) return 'idle'
  let success = false
  try {
    const card = snapshot ?? await rpc<Snapshot | null>('registration_card_snapshot', { p_key: job.submission_key })
    if (!card) throw new Error('Confirmation snapshot unavailable')
    await renderAndDeliverConfirmation(env, job.registration_id, card)
    success = true
  } catch {
    console.error('Confirmation job failed; retry state will be saved')
  }
  await rpc('finish_confirmation_job', { p_id: job.registration_id, p_lease: job.lease_id, p_success: success })
  return success ? 'completed' : 'retry'
}
