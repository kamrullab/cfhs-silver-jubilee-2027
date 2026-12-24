import { createRoot } from 'react-dom/client'
import { lazy, Suspense, useEffect } from 'react'
import { Registration } from './Registration'
import { Verify } from './Verify'
import { PortalPage, publicPageTitle } from './PortalPages'
import { SiteHeader } from './SiteHeader'
import { RegistrationLookup } from './RegistrationLookup'
import { BatchSummary, ContentFeed, EventClock, usePortal } from './PortalContent'
import './styles.css'
import './publicPages.css'

const school = 'চর ফকিরা উচ্চ বিদ্যালয়'
const AdminOverview = lazy(() => import('./AdminOverview').then(module => ({ default: module.AdminOverview })))

function HomeUpdates() {
  const { data, unavailable } = usePortal('announcements')
  return <section id="updates" className="notice home-update">
    <h2>অনুষ্ঠানের তথ্য</h2>
    {unavailable ? <p>অনুষ্ঠানের তারিখ এখন যাচাই করা যাচ্ছে না।</p> : <EventClock settings={data?.settings} />}
    {data?.settings && <p className="event-status">{data.settings.registration_open ? 'নিবন্ধন খোলা আছে' : 'নিবন্ধন এখন বন্ধ'}</p>}
    <a className="form-link" href="/schedule">সময়সূচি দেখুন</a>
  </section>
}

function App() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/'
  const registration = path === '/registration'
  const verification = path === '/verify'
  useEffect(() => {
    if (path !== '/') document.title = `${publicPageTitle(path)} | ${school}`
  }, [path])
  return (
    <>
      <a className="skip" href="#main">মূল অংশে যান</a>
      <SiteHeader path={path} school={school} />
      {registration ? <Registration /> : verification ? <Verify /> :
        path === '/my-registration' ? <RegistrationLookup /> : path === '/admin' ?
          <Suspense fallback={<main id="main" className="shell page-body"><p role="status">পৃষ্ঠা লোড হচ্ছে…</p></main>}><AdminOverview /></Suspense> :
        path !== '/' ? <PortalPage path={path} /> : <main id="main" className="jubilee-home">
        <section className="hero jubilee-hero">
          <div className="shell hero-layout">
            <div className="hero-intro">
              <p className="eyebrow">{school}</p>
              <h1>শুভ রজতজয়ন্তী <span>২০২৭</span></h1>
              <p className="hero-copy">২৫ বছরের স্মৃতি, ভালোবাসা, বন্ধুত্ব ও গৌরবময় পথচলার এক অনন্য উদযাপন।</p>
              <div className="hero-actions">
                <a className="button" href="/registration">নিবন্ধন করুন</a>
                <a className="button hero-secondary" href="/schedule">সময়সূচি দেখুন</a>
              </div>
            </div>
            <figure className="hero-art" aria-label="রজতজয়ন্তীর ২৫ বছর">
              <img src="/images/jubilee-reunion-cover.jpg" width="1448" height="1086" fetchPriority="high"
                alt="স্কুলের আঙিনায় প্রাক্তন সহপাঠীদের পুনর্মিলনের ইলাস্ট্রেশন" />
              <div className="hero-medallion" aria-hidden="true"><strong>২৫</strong><span>বছরের পথচলা</span></div>
            </figure>
          </div>
        </section>
        <div className="shell quick-actions" aria-label="নিবন্ধনের সেবা">
          <a href="/registration"><strong>নতুন নিবন্ধন</strong><span>নিজের ও অতিথিদের তথ্য জমা দিন</span></a>
          <a href="/my-registration"><strong>আমার নিবন্ধন</strong><span>মোবাইল নম্বর দিয়ে আগের কার্ড খুঁজুন</span></a>
          <a href="/verify"><strong>কার্ড যাচাই</strong><span>নিবন্ধন ও পেমেন্টের অবস্থা দেখুন</span></a>
        </div>
        <div className="shell details">
          <section id="about" className="home-story">
            <h2>২৫ বছরের স্মৃতি, একসাথে আগামীর পথে।</h2>
            <p>প্রাক্তন ও বর্তমান শিক্ষার্থী, শিক্ষক এবং শুভানুধ্যায়ীদের নিয়ে আমাদের রজতজয়ন্তীর আয়োজন। পুরোনো সহপাঠীদের সঙ্গে আবার দেখা হবে, ভাগ করে নেওয়া হবে বিদ্যালয়ের স্মৃতি।</p>
            <a className="form-link" href="/about">আয়োজন সম্পর্কে জানুন</a>
          </section>
          <HomeUpdates />
        </div>
        <ContentFeed section="announcements" heading="সর্বশেষ ঘোষণা" empty="এখনো কোনো ঘোষণা প্রকাশিত হয়নি।" limit={3} hideWhenEmpty />
        <section className="shell home-links home-directory" aria-labelledby="explore">
          <h2 id="explore">আয়োজনের বিভিন্ন বিভাগ</h2>
          <div className="portal-grid">
            {[
              ['/batches', 'ব্যাচভিত্তিক নিবন্ধন', 'ব্যাচের অংশগ্রহণের তথ্য দেখুন।'],
              ['/gallery', 'স্মৃতির গ্যালারি', 'বিদ্যালয় ও প্রিয় মুখগুলোর ছবি।'],
              ['/memories', '২৫ বছরের স্মৃতিচারণ', 'বিদ্যালয়ের পথচলা ও প্রাক্তনদের স্মৃতি।'],
              ['/sponsors', 'স্পন্সর ও অনুদান', 'আয়োজনে সহযোগিতার তথ্য।'],
              ['/guestbook', 'শুভেচ্ছাবার্তা', 'বিদ্যালয়কে জানানো শুভেচ্ছাগুলো পড়ুন।'],
              ['/contact', 'যোগাযোগ', 'আয়োজন কমিটির প্রকাশিত তথ্য দেখুন।'],
            ].map(([href, title, description]) => <a className="notice portal-link" key={href} href={href}>
              <h3>{title}</h3><p>{description}</p><span aria-hidden="true" className="portal-link-arrow">→</span>
            </a>)}
          </div>
        </section>
        <ContentFeed heading="স্মৃতির গ্যালারি" section="gallery" empty="ছবি প্রকাশ হলে এখানে দেখা যাবে।" limit={3} hideWhenEmpty />
        <BatchSummary heading="ব্যাচের অংশগ্রহণ" limit={5} hideWhenEmpty />
        <ContentFeed heading="আয়োজনে সহযোগিতা" section="sponsors" empty="স্পন্সরের তথ্য প্রকাশের অপেক্ষায়।" limit={3} hideWhenEmpty />
        <ContentFeed heading="উদযাপন কমিটির সঙ্গে যোগাযোগ" section="contact" empty="কমিটির যোগাযোগের তথ্য প্রকাশের অপেক্ষায়।" limit={2} hideWhenEmpty />
      </main>}
      <footer className="site-footer">
        <div className="shell footer-layout">
          <div><strong>{school}</strong><p>রজতজয়ন্তী উদযাপন ২০২৭</p></div>
          <nav aria-label="সহায়ক নেভিগেশন">
            <a href="/registration">নিবন্ধন</a><a href="/my-registration">আমার নিবন্ধন</a>
            <a href="/verify">কার্ড যাচাই</a><a href="/contact">যোগাযোগ</a>
          </nav>
        </div>
      </footer>
    </>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
