import { eventDays, eventVenue, firstEventDayStart, registrationDeadline } from './JubileeDetails'
import type { PortalItem } from './portalSections'

const key = 'cfhs-public-preview'
const query = new URLSearchParams(window.location.search).get('preview')

export const publicPreview = import.meta.env.DEV && (() => {
  try {
    if (query === '1') window.sessionStorage.setItem(key, '1')
    if (query === '0') window.sessionStorage.removeItem(key)
    return query === '1' || (query !== '0' && window.sessionStorage.getItem(key) === '1')
  } catch { return query === '1' }
})()

const examples: Record<string, [string, string][]> = {
  inclusions: [['সকালের নাস্তা', ''], ['টি-শার্ট ও ক্যাপ', ''], ['ম্যাগাজিন', ''], ['দুপুরের খাবার', '']],
  announcements: [
    ['পরীক্ষামূলক ঘোষণা', 'এই পাতার মাধ্যমে রেজিস্ট্রেশন, অনুষ্ঠান ও অন্যান্য ঘোষণা প্রকাশের বিন্যাস দেখানো হচ্ছে।'],
  ],
  schedule: [
    ['অতিথি গ্রহণ', 'প্রবেশ ও উপস্থিতি যাচাইয়ের পর্ব।'],
    ['উদ্বোধন ও শুভেচ্ছা', 'আয়োজক ও অতিথিদের বক্তব্যের পর্ব।'],
    ['স্মৃতিচারণ ও মিলনমেলা', 'সহপাঠী ও শিক্ষকদের সঙ্গে গল্প এবং স্মৃতি ভাগাভাগি।'],
  ],
  gallery: [
    ['পুরোনো দিনের ছবি', 'বিদ্যালয়ের অনুমোদিত ছবি প্রকাশ হলে এখানে দেখা যাবে।'],
    ['ব্যাচ পুনর্মিলন', 'ব্যাচের ছবি গ্যালারিতে কীভাবে সাজানো হবে, তার নমুনা।'],
  ],
  memories: [
    ['বিদ্যালয়ের স্মৃতি', 'প্রাক্তন শিক্ষার্থীদের লেখা স্মৃতিচারণ প্রকাশের নমুনা।'],
    ['প্রিয় শিক্ষকদের স্মরণে', 'শিক্ষকদের নিয়ে লেখা ও শ্রদ্ধাঞ্জলি প্রকাশের নমুনা।'],
  ],
  sponsors: [
    ['সহযোগিতার তথ্য', 'অনুমোদিত স্পন্সর ও সহযোগীদের বিবরণ এখানে থাকবে।'],
    ['অনুদানের খাত', 'রেজিস্ট্রেশনের সময় ঐচ্ছিক অনুদান নির্বাচন করে ফি হিসাব দেখা যাবে।'],
  ],
  guestbook: [
    ['একজন প্রাক্তন শিক্ষার্থী', 'প্রিয় বিদ্যালয় এবং সব শিক্ষক ও সহপাঠীর জন্য রজতজয়ন্তীর শুভেচ্ছা।'],
    ['একজন শুভানুধ্যায়ী', 'এই মিলনমেলার জন্য রইল আন্তরিক শুভকামনা।'],
  ],
  contact: [
    ['রজতজয়ন্তী উদযাপন কমিটি', 'প্রকাশের অনুমোদন পাওয়া ফোন, ইমেইল ও ঠিকানার জন্য এই বিভাগ রাখা হয়েছে। পরীক্ষামূলক সংস্করণে কোনো যোগাযোগ নম্বর নেই।'],
  ],
}
const sampleBatches = [
  { year: 2025, registrations: 19, guests: 3 },
  { year: 2015, registrations: 32, guests: 11 },
  { year: 2002, registrations: 24, guests: 8 },
]

export function publicPreviewData(section: string) {
  if (section === 'home') {
    const fields: [NonNullable<PortalItem['content_key']>, string, string][] = [
      ['hero', 'শুভ রজতজয়ন্তী ২০২৭', 'পুনর্মিলনের আয়োজন।'],
      ['story', '২৫ বছরের স্মৃতি', 'বিদ্যালয়ের স্মৃতি ভাগাভাগি ও পুরোনো সহপাঠীদের সঙ্গে দেখা।'],
      ['dates', eventDays, ''], ['venue', eventVenue, ''],
      ['deadline', registrationDeadline, ''], ['welcome', 'রজতজয়ন্তীতে স্বাগতম!', ''],
    ]
    return {
      settings: { event_at: firstEventDayStart, registration_open: true },
      items: fields.map(([content_key, title, description], index) => ({
        id: index + 1, content_key, title, description, image_url: null, starts_at: null,
      })),
      pricing: Object.entries({ alumni: 100000, student: 50000, guest: 100000 }).map(
        ([category, registration_fee_minor]) => ({ category, registration_fee_minor }),
      ),
    }
  }
  const items: PortalItem[] = (examples[section] ?? []).map(([title, description], index) => ({
    id: index + 1, title, description, image_url: null, starts_at: null,
  }))
  return {
    settings: { event_at: null, registration_open: true },
    items: section === 'batches' ? sampleBatches : items,
  }
}
