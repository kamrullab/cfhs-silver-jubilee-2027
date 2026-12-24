import { createRoot } from 'react-dom/client'
import { Registration } from './Registration'
import { Verify } from './Verify'
import { PortalPage, publicLinks } from './PortalPages'
import { RegistrationLookup } from './RegistrationLookup'
import { AdminOverview } from './AdminOverview'
import { BatchSummary, ContentFeed, EventClock, usePortal } from './PortalContent'
import './styles.css'

const school = 'চর ফকিরা উচ্চ বিদ্যালয়'

function HomeUpdates() {
  const { data } = usePortal('announcements')
  return <section id="updates" className="notice home-update">
    <h2>অনুষ্ঠানের তথ্য</h2>
    <EventClock settings={data?.settings} />
    <a className="form-link" href="/schedule">সময়সূচি দেখুন</a>
  </section>
}

function App() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/'
  const registration = path === '/registration'
  const verification = path === '/verify'
  return (
    <>
      <a className="skip" href="#main">মূল অংশে যান</a>
      <header className="shell site-header">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <a className="brand brand-lockup" href="/"><span className="brand-mark" aria-hidden="true">২৫</span><span>{school}<small>রজতজয়ন্তী উদযাপন ২০২৭</small></span></a>
          <a className="header-action" href="/registration" aria-current={registration ? 'page' : undefined}>নিবন্ধন করুন</a>
        </div>
        <nav className="site-nav" aria-label="প্রধান নেভিগেশন">
          {publicLinks.map(([href, label]) => <a key={href} href={href} aria-current={path === href ? 'page' : undefined}>{label}</a>)}
          <a href="/my-registration" aria-current={path === '/my-registration' ? 'page' : undefined}>আমার নিবন্ধন</a>
        </nav>
      </header>
      {registration ? <Registration /> : verification ? <Verify /> :
        path === '/my-registration' ? <RegistrationLookup /> : path === '/admin' ? <AdminOverview /> :
        path !== '/' ? <PortalPage path={path} /> : <main id="main">
        <section className="hero">
          <div className="shell hero-layout">
            <div>
              <p className="eyebrow">{school}</p>
              <h1>শুভ রজতজয়ন্তী <span>২০২৭</span></h1>
              <p className="hero-copy">২৫ বছরের স্মৃতি, ভালোবাসা, বন্ধুত্ব ও গৌরবময় পথচলার এক অনন্য উদযাপন।</p>
              <div className="hero-actions">
                <a className="button" href="/registration">নিবন্ধন করুন</a>
                <a className="button hero-secondary" href="/about">আয়োজন সম্পর্কে</a>
              </div>
            </div>
            <div className="seal" aria-hidden="true"><span>২৫</span><small>বছর</small></div>
          </div>
        </section>
        <div className="shell quick-actions" aria-label="নিবন্ধনের সেবা">
          <a href="/registration"><strong>নতুন নিবন্ধন</strong><span>নিজের ও অতিথিদের তথ্য জমা দিন</span></a>
          <a href="/my-registration"><strong>আমার নিবন্ধন</strong><span>মোবাইল নম্বর দিয়ে আগের কার্ড খুঁজুন</span></a>
          <a href="/verify"><strong>কার্ড যাচাই</strong><span>নিবন্ধন ও পেমেন্টের অবস্থা দেখুন</span></a>
        </div>
        <div className="shell details">
          <section id="about">
            <h2>২৫ বছরের স্মৃতি, একসাথে আগামীর পথে।</h2>
            <p>প্রাক্তন ও বর্তমান শিক্ষার্থী, শিক্ষক এবং শুভানুধ্যায়ীদের নিয়ে আমাদের রজতজয়ন্তীর আয়োজন। এই উদযাপনে পুরোনো সহপাঠীদের সঙ্গে আবার দেখা হবে, ভাগ করে নেওয়া হবে বিদ্যালয়ের স্মৃতি।</p>
          </section>
          <HomeUpdates />
        </div>
        <section className="shell home-links"><h2>সর্বশেষ ঘোষণা</h2>
          <ContentFeed section="announcements" empty="এখনো কোনো ঘোষণা প্রকাশিত হয়নি।" limit={3} />
        </section>
        <section className="shell home-links" aria-labelledby="explore">
          <h2 id="explore">রজতজয়ন্তীর আরও খবর</h2>
          <div className="portal-grid">
            {[
              ['/batches', 'ব্যাচভিত্তিক নিবন্ধন', 'ব্যাচের অংশগ্রহণের তথ্য দেখুন।'],
              ['/gallery', 'স্মৃতির গ্যালারি', 'বিদ্যালয় ও প্রিয় মুখগুলোর ছবি।'],
              ['/memories', '২৫ বছরের স্মৃতিচারণ', 'বিদ্যালয়ের পথচলা ও প্রাক্তনদের স্মৃতি।'],
              ['/sponsors', 'স্পন্সর ও অনুদান', 'আয়োজনে সহযোগিতার তথ্য।'],
            ].map(([href, title, description]) => <a className="notice portal-link" key={href} href={href}>
              <h3>{title}</h3><p>{description}</p>
            </a>)}
          </div>
        </section>
        <section className="shell home-links"><h2>স্মৃতির গ্যালারি</h2>
          <ContentFeed section="gallery" empty="ছবি প্রকাশ হলে এখানে দেখা যাবে।" limit={3} />
          <a className="button" href="/gallery">গ্যালারি দেখুন</a>
        </section>
        <section className="shell home-links"><h2>ব্যাচের অংশগ্রহণ</h2>
          <BatchSummary limit={5} />
          <a className="button" href="/batches">সব ব্যাচ দেখুন</a>
        </section>
        <section className="shell home-links"><h2>আয়োজনে সহযোগিতা</h2>
          <ContentFeed section="sponsors" empty="স্পন্সরের তথ্য প্রকাশের অপেক্ষায়।" limit={3} />
          <a className="button" href="/sponsors">সহযোগিতার তথ্য দেখুন</a>
        </section>
        <section className="shell home-links"><h2>উদযাপন কমিটির সঙ্গে যোগাযোগ</h2>
          <ContentFeed section="contact" empty="কমিটির যোগাযোগের তথ্য প্রকাশের অপেক্ষায়।" limit={2} />
          <a className="button" href="/contact">যোগাযোগ পৃষ্ঠা দেখুন</a>
        </section>
      </main>}
      <footer className="shell flex flex-wrap justify-between gap-4">
        <p>{school} · রজতজয়ন্তী ২০২৭</p>
        <nav className="flex flex-wrap gap-4" aria-label="সহায়ক নেভিগেশন">
          <a href="/contact">যোগাযোগ</a><a href="/verify">কার্ড যাচাই</a>
        </nav>
      </footer>
    </>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
