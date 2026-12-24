interface Context {
  request: Request
  env: { SUPABASE_URL?: string; SUPABASE_SERVICE_ROLE_KEY?: string }
}

const sections = new Set(['announcements', 'schedule', 'gallery', 'memories', 'sponsors', 'guestbook', 'contact'])

export async function onRequestGet({ request, env }: Context) {
  const section = new URL(request.url).searchParams.get('section')
  if (!section || (!sections.has(section) && section !== 'batches')) return Response.json({}, { status: 400 })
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
    const [settings, items] = await Promise.all([
      select('/rest/v1/event_settings?select=event_at,registration_open&id=eq.1'),
      section === 'batches'
        ? select('/rest/v1/rpc/portal_batch_summary')
        : select(`/rest/v1/portal_content?section=eq.${section}&published=eq.true&select=id,title,description,image_url,starts_at&order=sort_order.asc,id.asc&limit=100`),
    ])
    return Response.json({ settings: settings[0] ?? null, items }, {
      headers: { 'Cache-Control': 'public, max-age=30' },
    })
  } catch {
    return Response.json({}, { status: 503, headers: { 'Cache-Control': 'no-store' } })
  }
}
