import { PublicPageFrame } from './PublicPageFrame'
import './souvenir.css'

const souvenirTopics = [
  'রজতজয়ন্তীর সম্পাদনা পরিষদ', 'বাণী (৪টি)', 'সভাপতির বক্তব্য', 'সম্পাদকীয়',
  'বিদ্যালয়ের তথ্য', 'ছড়া, কবিতা ও স্মৃতি', 'ইউনিয়নের বীর মুক্তিযোদ্ধাদের তালিকা',
  'প্রথম ম্যানেজিং কমিটির ছবি ও তথ্য', 'রজতজয়ন্তী পরিচালনা কমিটি ও উপকমিটির ছবি ও তথ্য',
  'উপদেষ্টাদের ছবি ও তথ্য', 'গুণীজনদের নিয়ে লেখা', 'বিজ্ঞাপন ও ছবি',
]

const chapters = [
  { title: 'প্রারম্ভিক লেখা', topics: souvenirTopics.slice(0, 4) },
  { title: 'বিদ্যালয় ও এলাকার স্মৃতি', topics: souvenirTopics.slice(4, 7) },
  { title: 'কমিটি ও উপদেষ্টা', topics: souvenirTopics.slice(7, 10) },
  { title: 'অন্যান্য প্রকাশনা', topics: souvenirTopics.slice(10) },
]

export function SouvenirPage() {
  return <PublicPageFrame title="রজতজয়ন্তীর স্মরণিকা" intro="চর ফকিরা উচ্চ বিদ্যালয়ের রজতজয়ন্তী ২০২৭ উপলক্ষে প্রকাশনার প্রস্তাবিত বিষয়সূচি।" tone="gold">
    <section className="souvenir-contents" aria-labelledby="souvenir-heading">
      <header className="souvenir-heading">
        <img src="/jubilee-logo.png" width="400" height="400" alt="" />
        <h2 id="souvenir-heading">স্মরণিকার বিষয়সূচি</h2>
      </header>
      <div className="souvenir-chapters">
        {chapters.map(({ title, topics }) => <section key={title}>
          <h3>{title}</h3>
          <ul>{topics.map(topic => <li key={topic}>{topic}</li>)}</ul>
        </section>)}
      </div>
    </section>
  </PublicPageFrame>
}
