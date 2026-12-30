import { productionOrigin } from '../src/siteOrigin'

export function onRequest({ request, next }: { request: Request; next: () => Promise<Response> }) {
  const url = new URL(request.url)
  if (url.hostname !== 'cfhs27.pages.dev' || !['GET', 'HEAD'].includes(request.method)
    || url.pathname === '/api' || url.pathname.startsWith('/api/') || /\.[^/]+$/.test(url.pathname)) {
    return next()
  }
  const destination = new URL(productionOrigin)
  destination.pathname = url.pathname
  destination.search = url.search
  return new Response(null, { status: 302, headers: { Location: destination.href, 'Cache-Control': 'no-store' } })
}
