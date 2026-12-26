export const registrationDeadline = '১৫ জানুয়ারি ২০২৭'
export const eventDays = '৩০ ও ৩১ জানুয়ারি ২০২৭ · দুই দিন'
export const firstEventDayStart = '2027-01-30T00:00:00+06:00'
export const eventVenue = 'চর ফকিরা উচ্চ বিদ্যালয় মাঠ'

export const registrationCategories: Record<string, string> = {
  alumni: 'প্রাক্তন শিক্ষার্থী', student: 'বর্তমান শিক্ষার্থী', teacher: 'শিক্ষক',
  former_teacher: 'প্রাক্তন শিক্ষক', guest: 'অতিথি', other: 'অন্যান্য',
}

const fees: [string, string][] = [
  ['প্রাক্তন ছাত্রছাত্রী', '১,০০০ টাকা'],
  ['মেহমান', '১,০০০ টাকা'],
  ['বর্তমান ছাত্রছাত্রী', '৫০০ টাকা'],
]
const inclusions = ['সকালের নাস্তা', 'টি-শার্ট ও ক্যাপ', 'ম্যাগাজিন', 'দুপুরের খাবার']

export function JubileeFees({ entries = fees }: { entries?: [string, string][] }) {
  return <section className="notice jubilee-facts" aria-label="রেজিস্ট্রেশন ফি">
    <h2>রেজিস্ট্রেশন ফি</h2>
    <dl className="jubilee-fee-list">
      {entries.map(([label, amount]) => <div key={label}><dt>{label}</dt><dd>{amount}</dd></div>)}
    </dl>
  </section>
}

export function JubileeInclusions({ items = inclusions }: { items?: string[] } = {}) {
  if (!items.length) return null
  return <section className="notice jubilee-facts" aria-label="অনুষ্ঠানে যা থাকবে">
    <h2>অনুষ্ঠানে যা থাকবে</h2>
    <ul className="jubilee-inclusions">
      {items.map((item, index) => <li key={index}>{item}</li>)}
    </ul>
  </section>
}
