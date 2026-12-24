import { processConfirmationJob } from '../../_lib/confirmationJobs'
import type { ConfirmationEnv } from '../../_lib/renderConfirmation'

interface Context {
  request: Request
  env: ConfirmationEnv & { CONFIRMATION_RETRY_SECRET?: string }
}

async function authorized(header: string | null, secret: string) {
  if (!header?.startsWith('Bearer ') || header.length > 512) return false
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'],
  )
  const expected = await crypto.subtle.sign('HMAC', key, encoder.encode(secret))
  return crypto.subtle.verify('HMAC', key, expected, encoder.encode(header.slice(7)))
}

export async function onRequestPost({ request, env }: Context) {
  const secret = env.CONFIRMATION_RETRY_SECRET
  const headers = { 'Cache-Control': 'no-store' }
  if (!secret || secret.length < 32 || !await authorized(request.headers.get('Authorization'), secret)) {
    return Response.json({ error: 'Unauthorized' }, { status: 401, headers })
  }
  try {
    return Response.json({ state: await processConfirmationJob(env) }, { headers })
  } catch {
    return Response.json({ error: 'Confirmation queue unavailable' }, { status: 503, headers })
  }
}
