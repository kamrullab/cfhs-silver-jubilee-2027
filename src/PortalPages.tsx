import { BatchSummary, ContentFeed, EventClock, usePortal } from './PortalContent'
import { PublicNotice, PublicPageFrame } from './PublicPageFrame'

export const publicLinks = [
  ['/about', 'আয়োজন সম্পর্কে'],
  ['/schedule', 'সময়সূচি'],
  ['/batches', 'ব্যাচ'],
  ['/gallery', 'গ্যালারি'],
  ['/memories', 'স্মৃতিচারণ'],
  ['/sponsors', 'স্পন্সর ও অনুদান'],
  ['/guestbook', 'শুভেচ্ছাবার্তা'],
  ['/contact', 'যোগাযোগ'],
] as const

type PublicPage = { title: string; intro: string; empty?: string; links?: [string, string][] }
const pages: Record<string, PublicPage> = {
  '/about': {
    title: 'রজতজয়ন্তী সম্পর্কে',
    intro: '২৫ বছরের স্মৃতি, একসাথে আগামীর পথে।',
    links: [['/registration','নিবন্ধন করুন'], ['/schedule','সময়সূচি দেখুন']],
  },
  '/schedule': {
    title: 'অনুষ্ঠানের সময়সূচি',
    intro: 'অনুষ্ঠানের তারিখ ও পর্বগুলোর সময় এখানে প্রকাশ করা হবে।',
    empty: 'সময়সূচি এখনো প্রকাশিত হয়নি',
    links: [['/contact','আয়োজকদের সঙ্গে যোগাযোগ']],
  },
  '/batches': {
    title: 'ব্যাচভিত্তিক নিবন্ধন',
    intro: 'ব্যাচ অনুযায়ী নিবন্ধন, অংশগ্রহণ ও অতিথির হিসাব।',
    links: [['/registration','নিজের ব্যাচে নিবন্ধন করুন']],
  },
  '/gallery': {
    title: 'স্মৃতির গ্যালারি',
    intro: 'বিদ্যালয়, সহপাঠী ও পুনর্মিলনের ছবি।',
    empty: 'এখনো কোনো ছবি প্রকাশিত হয়নি',
    links: [['/memories','স্মৃতিচারণ পড়ুন']],
  },
  '/memories': {
    title: '২৫ বছরের স্মৃতিচারণ',
    intro: 'শ্রেণিকক্ষ, খেলার মাঠ আর প্রিয় মুখগুলোর স্মৃতি।',
    empty: 'স্মৃতিচারণ এখনো প্রকাশিত হয়নি',
    links: [['/gallery','স্মৃতির গ্যালারি দেখুন'], ['/guestbook','শুভেচ্ছাবার্তা পড়ুন']],
  },
  '/sponsors': {
    title: 'স্পন্সর ও অনুদান',
    intro: 'যাঁদের সহযোগিতায় রজতজয়ন্তীর আয়োজন এগিয়ে যাবে।',
    empty: 'সহযোগিতার তথ্য এখনো প্রকাশিত হয়নি',
    links: [['/contact','সহযোগিতার জন্য যোগাযোগ করুন']],
  },
  '/guestbook': {
    title: 'শুভেচ্ছাবার্তা',
    intro: 'বিদ্যালয়ের জন্য প্রাক্তন শিক্ষার্থী, শিক্ষক ও শুভানুধ্যায়ীদের শুভেচ্ছা।',
    empty: 'এখনো কোনো শুভেচ্ছাবার্তা প্রকাশিত হয়নি',
    links: [['/memories','স্মৃতিচারণ পড়ুন']],
  },
  '/contact': {
    title: 'যোগাযোগ',
    intro: 'চর ফকিরা উচ্চ বিদ্যালয় রজতজয়ন্তী উদযাপন কমিটি',
    empty: 'কমিটির যোগাযোগের তথ্য এখনো প্রকাশিত হয়নি',
    links: [['/about#faq','সাধারণ প্রশ্ন দেখুন'], ['/my-registration','নিজের নিবন্ধন খুঁজুন']],
  },
  '/registration/success': {
    title: 'নিবন্ধন নিশ্চিতকরণ',
    intro: 'নিবন্ধন জমা দেওয়ার পর আইডি ও JPEG কার্ড এই ধাপে দেখা যায়।',
    links: [['/my-registration','আগের নিবন্ধন খুঁজুন'], ['/verify','কার্ড যাচাই করুন']],
  },
}

export function publicPageTitle(path: string) {
  const serviceTitles: Record<string, string> = {
    '/registration': 'রজতজয়ন্তী নিবন্ধন',
    '/my-registration': 'আমার নিবন্ধন',
    '/verify': 'নিবন্ধন যাচাই',
    '/admin': 'আয়োজন ব্যবস্থাপনা',
  }
  return pages[path]?.title ?? serviceTitles[path] ?? 'পৃষ্ঠাটি পাওয়া যায়নি'
}

function ScheduleDate() {
  const { data, unavailable } = usePortal('schedule')
  if (!data && !unavailable) return null
  return <PublicNotice title="অনুষ্ঠানের তারিখ">
    {unavailable ? <p>তারিখ এখন যাচাই করা যাচ্ছে না।</p> : <EventClock settings={data?.settings} />}
  </PublicNotice>
}

export function PortalPage({ path }: { path: string }) {
  const page = pages[path]
  const section = path.slice(1)
  if (!page) return <PublicPageFrame title="পৃষ্ঠাটি পাওয়া যায়নি" intro="মেনু থেকে অন্য পৃষ্ঠা বেছে নিন।">
    <div className="public-page-actions"><a className="button" href="/">প্রচ্ছদে ফিরে যান</a></div>
  </PublicPageFrame>

  return <PublicPageFrame title={page.title} intro={page.intro}>
      {section === 'schedule' && <ScheduleDate />}
      {section === 'batches' && <BatchSummary />}
      {page.empty && <ContentFeed section={section} empty={page.empty} />}
      {path === '/about' && <>
        <div className="portal-grid about-grid">
          <PublicNotice title="আমাদের আয়োজন"><p>চর ফকিরা উচ্চ বিদ্যালয়ের প্রাক্তন ও বর্তমান শিক্ষার্থী, শিক্ষক ও শুভানুধ্যায়ীরা রজতজয়ন্তীতে একত্র হবেন।</p></PublicNotice>
          <PublicNotice title="কারা অংশ নিতে পারবেন?"><p>প্রাক্তন ও বর্তমান শিক্ষার্থী, বর্তমান ও প্রাক্তন শিক্ষক, অতিথি এবং শুভানুধ্যায়ীরা নিবন্ধন করতে পারবেন।</p></PublicNotice>
        </div>
        <section className="notice faq" id="faq">
        <h2>সাধারণ প্রশ্ন</h2>
        <details><summary>একই মোবাইল নম্বর দিয়ে আবার নিবন্ধন করা যাবে?</summary><p>হ্যাঁ। প্রতিটি নিবন্ধনের জন্য আলাদা নিবন্ধন আইডি পাওয়া যাবে।</p></details>
        <details><summary>পেমেন্ট জমা দেওয়ার পর কী হবে?</summary><p>নিবন্ধন আইডি দেওয়া হবে। আয়োজকেরা আলাদাভাবে পেমেন্ট যাচাই করবেন।</p></details>
        <details><summary>আগের কার্ড কীভাবে পাব?</summary><p><a className="form-link" href="/my-registration">আমার নিবন্ধন</a> পৃষ্ঠায় মোবাইল নম্বর যাচাই করুন।</p></details>
        </section>
      </>}
      {path === '/guestbook' && <PublicNotice title="শুভেচ্ছা প্রকাশের নিয়ম">
        <p>আয়োজকেরা পর্যালোচনার পর বার্তা প্রকাশ করেন। অনলাইনে বার্তা জমা চালু হলে এখানেই জানানো হবে।</p>
      </PublicNotice>}
      {path === '/registration/success' && <PublicNotice title="আগের কার্ড আবার পেতে চান?">
        <p>নিবন্ধনের সময় দেওয়া মোবাইল নম্বর যাচাই করে আগের নিবন্ধন ও সংরক্ষিত কার্ড খুঁজুন।</p>
      </PublicNotice>}
      {page.links && <nav className="public-page-actions" aria-label="পরবর্তী পদক্ষেপ">
        {page.links.map(([href, label]) => <a key={href} className="button" href={href}>{label}</a>)}
      </nav>}
  </PublicPageFrame>
}
