const cardIdPattern = /^CFHS-SJ27-\d{6,}$/
const maxLifetime = 7 * 24 * 60 * 60

async function signingKey(secret: string) {
  return crypto.subtle.importKey(
    'raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' },
    false, ['sign', 'verify'],
  )
}

type LinkPurpose = 'card' | 'details'

function payload(cardId: string, expires: number, purpose: LinkPurpose) {
  const scope = purpose === 'card' ? 'registration-card-download' : 'registration-private-details'
  return new TextEncoder().encode(`${scope}:v1:${cardId}:${expires}`)
}

export async function createCardDownloadUrl(origin: URL, cardId: string, secret: string, purpose: LinkPurpose = 'card') {
  if (origin.protocol !== 'https:' || !cardIdPattern.test(cardId) || secret.length < 32) {
    throw new Error('Invalid card download configuration')
  }
  const expires = Math.floor(Date.now() / 1000) + maxLifetime
  const signature = await crypto.subtle.sign('HMAC', await signingKey(secret), payload(cardId, expires, purpose))
  const hex = Array.from(new Uint8Array(signature), byte => byte.toString(16).padStart(2, '0')).join('')
  const url = new URL(purpose === 'card' ? '/api/registration/card' : '/my-registration/details', origin)
  const parameters = new URLSearchParams({ id: cardId, expires: String(expires), signature: hex }).toString()
  if (purpose === 'card') url.search = parameters
  else url.hash = parameters
  return url
}

export async function verifyCardDownloadUrl(url: URL, secret: string, purpose: LinkPurpose = 'card'): Promise<string | null> {
  const id = url.searchParams.get('id')
  const expiration = url.searchParams.get('expires')
  const signature = url.searchParams.get('signature')
  if (!id || !cardIdPattern.test(id) || !expiration || !/^\d{1,12}$/.test(expiration)
    || !signature || !/^[0-9a-f]{64}$/.test(signature) || secret.length < 32) return null

  const expires = Number(expiration)
  const now = Math.floor(Date.now() / 1000)
  if (expires <= now || expires > now + maxLifetime) return null
  const bytes = Uint8Array.from(signature.match(/../g)!, pair => Number.parseInt(pair, 16))
  return await crypto.subtle.verify('HMAC', await signingKey(secret), bytes, payload(id, expires, purpose)) ? id : null
}
