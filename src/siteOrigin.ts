export const productionOrigin = 'https://cfhsrajatjoyonti.online'

export function canonicalSiteOrigin(origin = productionOrigin) {
  const url = new URL(origin)
  return url.hostname === 'cfhs27.pages.dev' ? new URL(productionOrigin) : url
}
