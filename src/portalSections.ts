export const portalSections = {
  'school-info': 'বিদ্যালয়ের পরিচিতি',
  headteachers: 'প্রধান শিক্ষকদের কার্যকাল',
  donors: 'আজীবন দাতা সদস্য',
  souvenir: 'স্মরণিকার বিষয়সূচি',
  home: 'হোমপেজের লেখা',
  inclusions: 'অনুষ্ঠানে যা থাকবে',
  announcements: 'ঘোষণা',
  schedule: 'সময়সূচি',
  gallery: 'গ্যালারি',
  memories: 'স্মৃতিচারণ',
  sponsors: 'স্পন্সর ও অনুদান',
  guestbook: 'শুভেচ্ছাবার্তা',
  contact: 'যোগাযোগ',
}

export const homeFields = {
  hero: 'প্রধান শিরোনাম',
  story: 'আয়োজনের পরিচিতি',
  venue: 'অনুষ্ঠানের স্থান',
  dates: 'অনুষ্ঠানের তারিখের লেখা',
  deadline: 'রেজিস্ট্রেশনের শেষ তারিখের লেখা',
  welcome: 'স্বাগত বার্তা',
}

export type PortalSection = keyof typeof portalSections
export type HomeField = keyof typeof homeFields
export type PortalItem = {
  id: number
  title: string
  description: string
  image_url: string | null
  starts_at: string | null
  content_key?: HomeField | null
  phone?: string | null
  whatsapp?: boolean
}
export type EditablePortalItem = PortalItem & { sort_order: number; published: boolean }

export function isPortalSection(value: unknown): value is PortalSection {
  return typeof value === 'string' && Object.hasOwn(portalSections, value)
}

export const souvenirChapters = {
  intro: 'প্রারম্ভিক লেখা',
  school: 'বিদ্যালয় ও এলাকার স্মৃতি',
  committee: 'কমিটি ও উপদেষ্টা',
  other: 'অন্যান্য প্রকাশনা',
}
