import { BatchSummary, ContentFeed } from './PortalContent'
import { PublicNotice, PublicPageFrame } from './PublicPageFrame'
import type { PublicPageTone } from './PublicPageFrame'
import { SchedulePage } from './SchedulePage'
import { AboutPage } from './AboutPage'
import { RegistrationSuccess } from './RegistrationSuccess'
import { RegistrationDetails } from './RegistrationDetails'
import './contact.css'

type PublicPage = { title: string; intro: string; empty?: string; links?: [string, string][]; tone?: PublicPageTone }
const pages: Record<string, PublicPage> = {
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
}

export function publicPageTitle(path: string) {
  const serviceTitles: Record<string, string> = {
    '/registration': 'রজতজয়ন্তী রেজিস্ট্রেশন',
    '/my-registration': 'আমার রেজিস্ট্রেশন',
    '/my-registration/details': 'রেজিস্ট্রেশনের বিস্তারিত',
    '/admin': 'অ্যাডমিন প্যানেল',
    '/qr-enty': 'QR চেক-ইন',
    '/schedule': 'অনুষ্ঠানের সময়সূচি',
    '/about': 'ইভেন্ট সম্পর্কে',
    '/registration/success': 'রেজিস্ট্রেশন কনফার্মেশন',
  }
  return pages[path]?.title ?? serviceTitles[path] ?? 'পৃষ্ঠাটি পাওয়া যায়নি'
}

export function PortalPage({ path }: { path: string }) {
  if (path === '/schedule') return <SchedulePage />
  if (path === '/about') return <AboutPage />
  if (path === '/registration/success') return <RegistrationSuccess />
  if (path === '/my-registration/details') return <RegistrationDetails />
  const page = pages[path]
  const section = path.slice(1)
  if (!page) return <PublicPageFrame title="পৃষ্ঠাটি পাওয়া যায়নি" intro="মেনু থেকে অন্য পৃষ্ঠা বেছে নিন।">
    <div className="public-page-actions"><a className="button" href="/">প্রচ্ছদে ফিরে যান</a></div>
  </PublicPageFrame>

  return <PublicPageFrame title={page.title} intro={page.intro} tone={page.tone}>
      {section === 'batches' && <BatchSummary />}
      {path === '/contact' && <section className="contact-directory" aria-labelledby="contact-directory-title">
        <h2 id="contact-directory-title" className="sr-only">আয়োজন কমিটির সঙ্গে যোগাযোগ</h2>
        <div className="contact-cards">
          {['01816236936', '01830869064'].map((phone, index) => {
            const international = `880${phone.slice(1)}`
            return <article className="contact-card" key={phone} aria-label={phone}>
              <a className="contact-number" href={`tel:+${international}`}>
                <span aria-hidden="true">☎</span><bdi dir="ltr">{phone}</bdi>
              </a>
              <div className="contact-actions">
                <a href={`tel:+${international}`}>ফোন করুন</a>
                {index === 1 && <a href={`https://wa.me/${international}`}>WhatsApp</a>}
              </div>
            </article>
          })}
        </div>
      </section>}
      {page.empty && <ContentFeed section={section} empty={page.empty} hideWhenEmpty={path === '/contact'} />}
      {path === '/guestbook' && <PublicNotice title="শুভেচ্ছা প্রকাশের নিয়ম">
        <p>আয়োজকেরা পর্যালোচনার পর বার্তা প্রকাশ করেন। অনলাইনে বার্তা জমা চালু হলে এখানেই জানানো হবে।</p>
      </PublicNotice>}
      {page.links && <nav className="public-page-actions" aria-label="পরবর্তী পদক্ষেপ">
        {page.links.map(([href, label]) => <a key={href} className="button" href={href}>{label}</a>)}
      </nav>}
  </PublicPageFrame>
}
