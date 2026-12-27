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

const donors = [
  'বজলুর রহমান', 'মোঃ ইদ্রিছ মিয়া', 'আবুল বাসার ইঞ্জিনিয়ার', 'জাহাঙ্গীর আলম',
  'আবদুল কুদ্দুছ', 'সফিকুল আলম', 'মাহফুজুর রহমান', 'নুর মোঃ সর্দার',
  'মোঃ মোস্তফা', 'জিয়াউল হক', 'আবদুল গফরান', 'মোঃ মোস্তফা মিস্ত্রী',
  'আবদুল হক ফোরম্যান', 'আইয়ুব আলী', 'আক্তারুজ্জামান', 'সুরেন্দ্র কুমার নাথ',
  'মোঃ ইলিয়াছ', 'হাজী মোঃ আবুল খায়ের', 'মফিজুর রহমান', 'শাহ আলম মিস্ত্রী',
  'মশিউর রহমান', 'মিজানুর রহমান', 'আবুল কাসেম', 'হাজী মোঃ হানিফ পাটোয়ারী',
  'নাছিরুল হক', 'শুধাংশু চন্দ্র ভৌমিক', 'নির্মলা বালা দেবী', 'চন্দন চন্দ্র ভৌমিক',
  'বিপ্লব চন্দ্র ভৌমিক', 'লাইলী বেগম', 'আবদুল খালেক', 'মোস্তফা চৌধুরী',
  'আবদুল ওয়াদুদ ভূঁঞা', 'কাজী এম. এ. করিম বেলাল', 'নাজমুন নাহার', 'ডাঃ জহির উদ্দিন',
  'আহছান উল্যাহ মানিক', 'নাজমুল হক নাজিম', 'মোঃ ফয়েজ উল্যাহ', 'জামাল উদ্দিন লিটন',
  'মাকসুদাহ হক বুবলী', 'মিজানুর রহমান বাদল', 'ইউসুফ নবী', 'জায়দল হক কচি',
  'মিজানুর রহমান', 'ডাঃ শওকত আল ইমরান ইমরোজ',
]
const number = new Intl.NumberFormat('bn-BD', { useGrouping: false })

const souvenirTopics = [
  'রজতজয়ন্তীর সম্পাদনা পরিষদ', 'বাণী', 'সভাপতির বক্তব্য', 'সম্পাদকীয়',
  'বিদ্যালয়ের তথ্য', 'ছড়া, কবিতা ও স্মৃতি', 'ইউনিয়নের বীর মুক্তিযোদ্ধাদের তালিকা',
  'প্রথম ম্যানেজিং কমিটির তথ্য', 'রজতজয়ন্তী পরিচালনা কমিটি ও উপকমিটির তথ্য',
  'উপদেষ্টাদের তথ্য',
]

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
      </section>
      <div className="school-archive-grid">
        <section id="donors" className="notice school-archive-section">
          <h2>আজীবন দাতা সদস্য</h2>
          <p>বিদ্যালয়ের ফলকে থাকা ৪৬ জন দাতা সদস্যের নাম।</p>
          <ol className="school-donors">
            {donors.map((name, index) => <li key={index}><span aria-hidden="true">{number.format(index + 1)}</span>{name}</li>)}
          </ol>
        </section>
        <section id="souvenir" className="notice school-archive-section">
          <h2>রজতজয়ন্তীর স্মরণিকা</h2>
          <p>স্মরণিকার খসড়ায় পাঠযোগ্য বিষয়গুলো।</p>
          <ul className="school-souvenir">
            {souvenirTopics.map(topic => <li key={topic}>{topic}</li>)}
          </ul>
        </section>
      </div>
    </div>
  </PublicPageFrame>
}
