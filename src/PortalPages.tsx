import { BatchSummary, ContentFeed, EventClock, usePortal } from './PortalContent'
import { PublicNotice, PublicPageFrame } from './PublicPageFrame'
import type { PublicPageTone } from './PublicPageFrame'
import { eventDays, eventVenue, JubileeInclusions } from './JubileeDetails'

type PublicPage = { title: string; intro: string; empty?: string; links?: [string, string][]; tone?: PublicPageTone }
const pages: Record<string, PublicPage> = {
  '/about': {
    title: 'ইভেন্ট সম্পর্কে',
    intro: '২৫ বছরের স্মৃতি, একসাথে আগামীর পথে।',
    links: [['/registration','রেজিস্ট্রেশন করুন'], ['/schedule','শিডিউল দেখুন']],
  },
  '/schedule': {
    title: 'ইভেন্ট শিডিউল',
    tone: 'gold',
    intro: 'অনুষ্ঠানের তারিখ ও পর্বগুলোর সময় এখানে প্রকাশ করা হবে।',
    empty: 'শিডিউল এখনো প্রকাশিত হয়নি',
    links: [['/contact','আয়োজকদের সঙ্গে যোগাযোগ']],
  },
  '/batches': {
    title: 'ব্যাচভিত্তিক রেজিস্ট্রেশন',
    tone: 'blue',
    intro: 'ব্যাচ অনুযায়ী রেজিস্ট্রেশন, অংশগ্রহণ ও অতিথির হিসাব।',
    links: [['/registration','নিজের ব্যাচে রেজিস্ট্রেশন করুন']],
  },
  '/gallery': {
    title: 'স্মৃতির গ্যালারি',
    tone: 'gold',
    intro: 'বিদ্যালয়, সহপাঠী ও পুনর্মিলনের ছবি।',
    empty: 'এখনো কোনো ছবি প্রকাশিত হয়নি',
    links: [['/memories','স্মৃতিচারণ পড়ুন']],
  },
  '/memories': {
    title: '২৫ বছরের স্মৃতিচারণ',
    tone: 'gold',
    intro: 'শ্রেণিকক্ষ, খেলার মাঠ আর প্রিয় মুখগুলোর স্মৃতি।',
    empty: 'স্মৃতিচারণ এখনো প্রকাশিত হয়নি',
    links: [['/gallery','স্মৃতির গ্যালারি দেখুন'], ['/guestbook','গেস্টবুক দেখুন']],
  },
  '/sponsors': {
    title: 'স্পন্সর ও ডোনেশন',
    tone: 'gold',
    intro: 'যাঁদের সহযোগিতায় রজতজয়ন্তীর আয়োজন এগিয়ে যাবে।',
    empty: 'সহযোগিতার তথ্য এখনো প্রকাশিত হয়নি',
    links: [['/contact','সহযোগিতার জন্য যোগাযোগ করুন']],
  },
  '/guestbook': {
    title: 'গেস্টবুক',
    tone: 'gold',
    intro: 'বিদ্যালয়ের জন্য প্রাক্তন শিক্ষার্থী, শিক্ষক ও শুভানুধ্যায়ীদের শুভেচ্ছা।',
    empty: 'এখনো কোনো শুভেচ্ছাবার্তা প্রকাশিত হয়নি',
    links: [['/memories','স্মৃতিচারণ পড়ুন']],
  },
  '/contact': {
    title: 'যোগাযোগ',
    tone: 'blue',
    intro: 'চর ফকিরা উচ্চ বিদ্যালয় রজতজয়ন্তী উদযাপন কমিটি',
    empty: 'কমিটির যোগাযোগের তথ্য এখনো প্রকাশিত হয়নি',
    links: [['/about#faq','আপনার প্রশ্ন দেখুন'], ['/my-registration','নিজের রেজিস্ট্রেশন খুঁজুন']],
  },
  '/registration/success': {
    title: 'রেজিস্ট্রেশন কনফার্মেশন',
    intro: 'রেজিস্ট্রেশন জমা দেওয়ার পর আইডি ও জেপিইজি কার্ড এই ধাপে দেখা যায়।',
    links: [['/my-registration','আগের রেজিস্ট্রেশন খুঁজুন'], ['/verify','কার্ড ভেরিফাই করুন']],
  },
}

export function publicPageTitle(path: string) {
  const serviceTitles: Record<string, string> = {
    '/registration': 'রজতজয়ন্তী রেজিস্ট্রেশন',
    '/my-registration': 'আমার রেজিস্ট্রেশন',
    '/verify': 'কার্ড ভেরিফিকেশন',
    '/admin': 'অ্যাডমিন প্যানেল',
  }
  return pages[path]?.title ?? serviceTitles[path] ?? 'পৃষ্ঠাটি পাওয়া যায়নি'
}

function ScheduleDate() {
  const { data } = usePortal('schedule')
  return <div className="jubilee-fact-grid">
    <PublicNotice title="তারিখ ও ভেন্যু">
      <p>{eventDays}</p>
      {data?.settings?.event_at && <EventClock settings={data.settings} />}
      <p><strong>ভেন্যু:</strong> {eventVenue}</p>
    </PublicNotice>
    <JubileeInclusions />
  </div>
}

export function PortalPage({ path }: { path: string }) {
  const page = pages[path]
  const section = path.slice(1)
  if (!page) return <PublicPageFrame title="পৃষ্ঠাটি পাওয়া যায়নি" intro="মেনু থেকে অন্য পৃষ্ঠা বেছে নিন।">
    <div className="public-page-actions"><a className="button" href="/">প্রচ্ছদে ফিরে যান</a></div>
  </PublicPageFrame>

  return <PublicPageFrame title={page.title} intro={page.intro} tone={page.tone}>
      {section === 'schedule' && <ScheduleDate />}
      {section === 'batches' && <BatchSummary />}
      {page.empty && <ContentFeed section={section} empty={page.empty} />}
      {path === '/about' && <>
        <div className="portal-grid about-grid">
          <PublicNotice title="আমাদের আয়োজন"><p>চর ফকিরা উচ্চ বিদ্যালয়ের প্রাক্তন ও বর্তমান শিক্ষার্থী, শিক্ষক ও শুভানুধ্যায়ীরা রজতজয়ন্তীতে একত্র হবেন।</p></PublicNotice>
          <PublicNotice title="কারা অংশ নিতে পারবেন?"><p>প্রাক্তন ও বর্তমান শিক্ষার্থী, বর্তমান ও প্রাক্তন শিক্ষক, অতিথি এবং শুভানুধ্যায়ীরা রেজিস্ট্রেশন করতে পারবেন।</p></PublicNotice>
        </div>
        <section className="notice faq" id="faq">
        <h2>আপনার প্রশ্ন</h2>
        <details><summary>একই মোবাইল নম্বর দিয়ে আবার রেজিস্ট্রেশন করা যাবে?</summary><p>হ্যাঁ। প্রতিটি রেজিস্ট্রেশনের জন্য আলাদা রেজিস্ট্রেশন আইডি পাওয়া যাবে।</p></details>
        <details><summary>পেমেন্ট জমা দেওয়ার পর কী হবে?</summary><p>রেজিস্ট্রেশন আইডি দেওয়া হবে। আয়োজকেরা আলাদাভাবে পেমেন্ট যাচাই করবেন।</p></details>
        <details><summary>আগের কার্ড কীভাবে পাব?</summary><p>রেজিস্ট্রেশনের কনফার্মেশন ইমেইলের কার্ড লিংক দেখুন। <a className="form-link" href="/my-registration">আমার রেজিস্ট্রেশন</a> পৃষ্ঠায় মোবাইল নম্বর দিয়ে রেজিস্ট্রেশন খুঁজতে পারবেন।</p></details>
        </section>
      </>}
      {path === '/guestbook' && <PublicNotice title="শুভেচ্ছা প্রকাশের নিয়ম">
        <p>আয়োজকেরা পর্যালোচনার পর বার্তা প্রকাশ করেন। অনলাইনে বার্তা জমা চালু হলে এখানেই জানানো হবে।</p>
      </PublicNotice>}
      {path === '/registration/success' && <PublicNotice title="আগের কার্ড আবার পেতে চান?">
        <p>মোবাইল নম্বর দিয়ে রেজিস্ট্রেশন খুঁজুন। জেপিইজি কার্ডের জন্য নিশ্চিতকরণ ইমেইলের লিংক ব্যবহার করুন।</p>
      </PublicNotice>}
      {page.links && <nav className="public-page-actions" aria-label="পরবর্তী পদক্ষেপ">
        {page.links.map(([href, label]) => <a key={href} className="button" href={href}>{label}</a>)}
      </nav>}
  </PublicPageFrame>
}
