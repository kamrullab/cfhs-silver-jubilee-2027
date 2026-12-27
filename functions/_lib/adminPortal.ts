import { homeFields, isPortalSection, souvenirChapters } from '../../src/portalSections'

const columns = 'id,title,description,image_url,starts_at,content_key,phone,whatsapp,sort_order,published'
const idPattern = /^[1-9]\d{0,15}$/

export async function adminPortal({
  url, base, headers, write, input, json,
}: {
  url: URL
  base: string
  headers: Record<string, string>
  write: boolean
  input: Record<string, unknown> | null
  json: (data: unknown, status?: number) => Response
}) {
  const section = write ? input?.section : url.searchParams.get('section')
  if (!isPortalSection(section)) return json({ message: 'সঠিক বিভাগ বেছে নিন।' }, 400)
  const endpoint = new URL('/rest/v1/portal_content', base)
  endpoint.searchParams.set('section', 'eq.' + section)
  endpoint.searchParams.set('select', columns)

  if (!write) {
    const page = url.searchParams.get('page') ?? '0'
    if (!/^\d{1,5}$/.test(page)) return json({ message: 'পৃষ্ঠা নম্বর সঠিক নয়।' }, 400)
    endpoint.searchParams.set('order', 'sort_order.asc,id.asc')
    endpoint.searchParams.set('offset', String(Number(page) * 50))
    endpoint.searchParams.set('limit', '51')
    const response = await fetch(endpoint, { headers })
    if (!response.ok) throw new Error()
    const items = await response.json() as unknown[]
    return json({ items: items.slice(0, 50), hasMore: items.length > 50 })
  }

  const id = input?.id == null ? '' : String(input.id)
  if (id && !idPattern.test(id)) return json({ message: 'আইটেম সঠিক নয়।' }, 400)
  if (id) endpoint.searchParams.set('id', 'eq.' + id)
  const operation = input?.operation
  let method: string
  let data: unknown
  if (operation === 'delete' && id) method = 'DELETE'
  else if (operation === 'publish' && id && typeof input?.published === 'boolean') {
    method = 'PATCH'
    data = { published: input.published }
  } else if (operation === 'save' && input) {
    const { title, description, image_url, starts_at, sort_order, content_key, phone, whatsapp } = input
    if (typeof title !== 'string' || !title.trim() || title.trim().length > 180 ||
        typeof description !== 'string' || description.length > 5000 ||
        (section === 'souvenir' && !Object.hasOwn(souvenirChapters, description)) ||
        (image_url !== null && (typeof image_url !== 'string' || image_url.length > 1000 ||
          !URL.canParse(image_url) || new URL(image_url).protocol !== 'https:' || !image_url.startsWith('https://'))) ||
        (starts_at !== null && (typeof starts_at !== 'string' || !Number.isFinite(Date.parse(starts_at)))) ||
        typeof sort_order !== 'number' || !Number.isInteger(sort_order) || Math.abs(sort_order) > 99999 ||
        (section === 'home' && (typeof content_key !== 'string' || !Object.hasOwn(homeFields, content_key))) ||
        (phone !== null && (section !== 'contact' || typeof phone !== 'string' || !/^01[3-9]\d{8}$/.test(phone)))) {
      return json({ message: 'শিরোনাম, ছবি, তারিখ ও অন্যান্য তথ্য যাচাই করুন।' }, 400)
    }
    method = id ? 'PATCH' : 'POST'
    data = {
      section, title: title.trim(), description, image_url, starts_at, sort_order,
      content_key: section === 'home' ? content_key : null, phone,
      whatsapp: Boolean(phone && whatsapp === true),
    }
  } else return json({ message: 'অনুরোধটি সঠিক নয়।' }, 400)

  const response = await fetch(endpoint, {
    method, headers: { ...headers, Prefer: 'return=representation' },
    body: data ? JSON.stringify(data) : undefined,
  })
  if (response.status === 409) return json({ message: 'এই হোমপেজের তথ্য আগে থেকেই আছে। তালিকা থেকে সম্পাদনা করুন।' }, 409)
  if (!response.ok) throw new Error()
  const [item] = await response.json() as unknown[]
  if (!item) return json({ message: 'আইটেমটি পাওয়া যায়নি।' }, 404)
  return json({ item })
}
