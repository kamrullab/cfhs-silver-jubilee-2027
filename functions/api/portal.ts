import { registrationStatus } from '../../src/registrationWindow'
import { isPortalSection } from '../../src/portalSections'

interface Context {
  request: Request
  env: { SUPABASE_URL?: string; SUPABASE_SERVICE_ROLE_KEY?: string }
}

export async function onRequestGet({ request, env }: Context) {
  const section = new URL(request.url).searchParams.get('section')
  if (!section || (!isPortalSection(section) && section !== 'batches')) return Response.json({}, { status: 400 })
  const { SUPABASE_URL: base, SUPABASE_SERVICE_ROLE_KEY: key } = env
  if (!base || !key) return Response.json({ state: 'setup_pending', settings: null, items: [] }, {
    headers: { 'Cache-Control': 'no-store' },
  })
  const headers = { apikey: key, Authorization: `Bearer ${key}` }

  try {
    async function select(path: string) {
      const response = await fetch(new URL(path, base), { headers })
      if (!response.ok) throw new Error('Portal data unavailable')
      return response.json()
    }
    const [settings, items, pricing] = await Promise.all([
      select('/rest/v1/event_settings?select=event_at,registration_open,registration_closes_at,registration_opens_at&id=eq.1'),
      section === 'batches'
        ? select('/rest/v1/rpc/portal_batch_summary')
        : select(`/rest/v1/portal_content?section=eq.${section}&published=eq.true&select=id,title,description,image_url,starts_at,content_key,phone,whatsapp&order=sort_order.asc,id.asc&limit=100`),
      section === 'home'
        ? select('/rest/v1/pricing_settings?select=category,registration_fee_minor&active=eq.true&order=category.asc')
        : [],
    ])
    const event = settings[0] ?? null
    const settingsForPage = event && { ...event, registration_enabled: event.registration_open, registration_open: registrationStatus(event) === 'open' }
    return Response.json({ settings: settingsForPage, items, pricing }, {
      headers: { 'Cache-Control': 'no-store' },
    })
  } catch {
    return Response.json({}, { status: 503, headers: { 'Cache-Control': 'no-store' } })
  }
}
