import { PublicPageFrame } from './PublicPageFrame'
import './schoolArchive.css'

const teachers = [
  ['মোঃ শাহাব উদ্দিন', 'বি.এ, বি.এড', '০১/০১/১৯৯৫', '৩১/০৭/১৯৯৫'],
  ['মোহাম্মদ আনোয়ারুল হক মিন্টু', 'বি.এ, বি.পি.এড (ভারপ্রাপ্ত)', '০১/০৮/১৯৯৫', '১৪/০৫/১৯৯৬'],
  ['মোঃ কামরুজ্জামান', 'এম.এস.এস, এম.এড', '১৫/০৫/১৯৯৬', '৩১/০৮/২০২১'],
  ['মোঃ আজিজুর রহমান', 'বি.এ, বি.এড (ভারপ্রাপ্ত)', '০১/০৯/২০২১', '০৫/১১/২০২১'],
  ['মোঃ নুরুল আমিন আতিকী', 'বি.এ, বি.এড (ভারপ্রাপ্ত)', '০৬/১১/২০২১', '১২/০৫/২০২২'],
  ['মোঃ আজিজুর রহমান', 'বি.এ, বি.এড (ভারপ্রাপ্ত)', '১৩/০৫/২০২২', '৩০/১১/২০২২'],
  ['মোঃ ফারুক', 'বি.এসসি, বি.এড', '০১/১২/২০২২', 'ফলকে উল্লেখ নেই'],
]

function ArchiveImage({ file, label }: { file: string; label: string }) {
  const src = '/school-archive/' + file + '.png'
  return <figure className="school-archive-image">
    <a href={src} target="_blank" rel="noreferrer" aria-label={label + ' পূর্ণ আকারে খুলুন'}>
      <img src={src} alt={label} width={1200} height={1600} loading="lazy" />
    </a>
    <figcaption><a href={src} target="_blank" rel="noreferrer">পূর্ণ আকারে দেখুন <span aria-hidden="true">↗</span></a></figcaption>
  </figure>
}

export function SchoolArchive() {
  return <PublicPageFrame title="বিদ্যালয়ের আর্কাইভ" intro="চর ফকিরা উচ্চ বিদ্যালয়, কোম্পানীগঞ্জ, নোয়াখালী" tone="gold">
    <div className="school-archive">
      <dl className="school-archive-facts">
        <div><dt>প্রতিষ্ঠা</dt><dd>৯ ডিসেম্বর ১৯৮৯</dd></div>
        <div><dt>প্রথম স্বীকৃতি</dt><dd>১ জানুয়ারি ১৯৯৫</dd></div>
        <div><dt>প্রতিষ্ঠাতা</dt><dd>জনাব এতিম আলী</dd></div>
      </dl>
      <nav className="school-archive-links" aria-label="আর্কাইভের বিভাগ">
        <a href="#headteachers">প্রধান শিক্ষকবৃন্দ</a>
        <a href="#donors">আজীবন দাতা সদস্য</a>
        <a href="#souvenir">স্মরণিকার খসড়া</a>
      </nav>
      <section id="headteachers" className="notice school-archive-section">
        <h2>প্রধান শিক্ষকবৃন্দ ও তাঁদের কার্যকাল</h2>
        <ul className="school-teachers">
          {teachers.map(([name, qualification, start, end]) => <li key={start}>
            <div><strong>{name}</strong><span>{qualification}</span></div>
            <p>{end === 'ফলকে উল্লেখ নেই' ? start + ' থেকে · শেষ তারিখ উল্লেখ নেই' : start + ' থেকে ' + end}</p>
          </li>)}
        </ul>
        <ArchiveImage file="headteachers" label="প্রধান শিক্ষকবৃন্দের নাম, ছবি ও কার্যকালের মূল ফলক" />
      </section>
      <div className="school-archive-grid">
        <section id="donors" className="notice school-archive-section">
          <h2>আজীবন দাতা সদস্য</h2>
          <p>বিদ্যালয়ের ফলকে ৪৬ জন দাতা সদস্যের নাম রয়েছে।</p>
          <ArchiveImage file="donors" label="আজীবন দাতা সদস্যদের মূল তালিকা" />
        </section>
        <section id="souvenir" className="notice school-archive-section">
          <h2>রজতজয়ন্তীর স্মরণিকা</h2>
          <p>স্মরণিকার বিষয়সূচির হাতে লেখা খসড়া।</p>
          <ArchiveImage file="souvenir-draft" label="রজতজয়ন্তীর স্মরণিকার হাতে লেখা খসড়া" />
        </section>
      </div>
    </div>
  </PublicPageFrame>
}
