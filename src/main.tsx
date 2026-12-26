import { createRoot } from 'react-dom/client'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Registration } from './Registration'
import { PortalPage, publicPageTitle } from './PortalPages'
import { SiteHeader } from './SiteHeader'
import { RegistrationLookup } from './RegistrationLookup'
import { BatchSummary, ContentFeed, EventClock, usePortal } from './PortalContent'
import { publicPreview } from './publicPreview'
import { eventDays, eventVenue, firstEventDayStart, registrationDeadline, JubileeFees, JubileeInclusions } from './JubileeDetails'
import './styles.css'
import './publicPages.css'

const school = 'চর ফকিরা উচ্চ বিদ্যালয়'
const AdminOverview = lazy(() => import('./AdminOverview').then(module => ({ default: module.AdminOverview })))
const directory = [
  { title: 'অংশগ্রহণ ও সহায়তা', links: [
    ['/batches', 'ব্যাচভিত্তিক রেজিস্ট্রেশন', 'পাসের সাল দিয়ে ব্যাচ খুঁজুন'],
    ['/sponsors', 'স্পন্সর ও ডোনেশন', 'আয়োজনে সহযোগিতার তথ্য'],
    ['/contact', 'যোগাযোগ', 'আয়োজন কমিটির সঙ্গে যোগাযোগ'],
  ] },
  { title: 'স্মৃতি ও শুভেচ্ছা', links: [
    ['/gallery', 'স্মৃতির গ্যালারি', 'বিদ্যালয় ও পুনর্মিলনের ছবি'],
    ['/memories', '২৫ বছরের স্মৃতিচারণ', 'বিদ্যালয়ের পথচলা ও প্রাক্তনদের স্মৃতি'],
    ['/guestbook', 'গেস্টবুক', 'বিদ্যালয়ের জন্য প্রকাশিত শুভেচ্ছা'],
  ] },
]

function HomeUpdates() {
  const { data, unavailable } = usePortal('announcements')
  const registration = data?.settings?.registration_open
  const eventAt = data?.settings?.event_at
  const onlineStatus = publicPreview ? 'পরীক্ষার জন্য খোলা'
    : registration === true ? 'খোলা আছে'
    : registration === false ? 'বন্ধ আছে'
    : unavailable || data ? 'অবস্থা জানা যাচ্ছে না' : ''
  return <section id="updates" className="home-update" aria-labelledby="event-info">
    <div className="home-update-heading">
      <h2 id="event-info">অনুষ্ঠানের তথ্য</h2>
      <img src="/jubilee-logo.png" alt="" width={400} height={400} />
    </div>
    <EventClock eventAt={eventAt ?? firstEventDayStart}
      countdownLabel={eventAt ? 'অনুষ্ঠান শুরু হতে বাকি' : 'অনুষ্ঠানের দিন আসতে বাকি'} />
    <dl className="event-overview">
      <div><dt>অনুষ্ঠান</dt><dd>{eventDays}</dd></div>
      <div><dt>ভেন্যু</dt><dd>{eventVenue}</dd></div>
      <div><dt>অনলাইন রেজিস্ট্রেশন</dt><dd className="online-registration-status" role="status">
        {onlineStatus && <span className={registration ? 'event-live-tag' : undefined}>{onlineStatus}</span>}
      </dd></div>
      <div><dt>রেজিস্ট্রেশনের শেষ তারিখ</dt><dd><time dateTime="2027-01-15">{registrationDeadline}</time></dd></div>
    </dl>
    <a className="event-schedule-link" href="/schedule">সময়সূচি দেখুন <span aria-hidden="true">→</span></a>
    <JubileeWelcome eventAt={eventAt} />
  </section>
}

function JubileeWelcome({ eventAt }: { eventAt?: string | null }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const key = 'cfhs-jubilee-welcome-shown'
    try { if (sessionStorage.getItem(key)) return } catch { /* Storage may be disabled. */ }
    const timer = window.setTimeout(() => {
      dialog.current?.showModal()
      setOpen(true)
      try { sessionStorage.setItem(key, '1') } catch { /* The notice can still be dismissed. */ }
    }, 850)
    return () => window.clearTimeout(timer)
  }, [])

  return <dialog ref={dialog} className="jubilee-welcome" onClose={() => setOpen(false)} aria-labelledby="jubilee-welcome-title" aria-describedby="jubilee-welcome-details">
    <button className="jubilee-welcome-close" type="button" aria-label="স্বাগত বার্তা বন্ধ করুন" onClick={() => dialog.current?.close()}>×</button>
    <img src="/jubilee-logo.png" alt="" width={400} height={400} />
    <h2 id="jubilee-welcome-title">রজতজয়ন্তীতে স্বাগতম!</h2>
    <p id="jubilee-welcome-details">{eventDays}<br />{eventVenue}</p>
    {open && <EventClock eventAt={eventAt ?? firstEventDayStart}
      countdownLabel={eventAt ? 'অনুষ্ঠান শুরু হতে বাকি' : 'অনুষ্ঠানের দিন আসতে বাকি'} />}
    <div className="jubilee-welcome-actions">
      <a href="/registration">রেজিস্ট্রেশন করুন <span aria-hidden="true">→</span></a>
      <a href="/schedule">সময়সূচি দেখুন</a>
    </div>
  </dialog>
}

function App() {
  const requestedPath = window.location.pathname.replace(/\/+$/, '') || '/'
  const path = requestedPath === '/verify' ? '/my-registration' : requestedPath
  const registration = path === '/registration'
  useEffect(() => {
    if (requestedPath === '/verify') {
      const preview = new URLSearchParams(window.location.search).get('preview')
      window.history.replaceState(null, '', preview === '1' || preview === '0' ? `${path}?preview=${preview}` : path)
    }
    if (path !== '/') document.title = `${publicPageTitle(path)} | ${school}`
  }, [path, requestedPath])
  if (path === '/admin' || path === '/qr-enty') return <>
    <a className="skip" href="#main">মূল অংশে যান</a>
    <Suspense fallback={<main id="main" className="shell page-body"><p role="status">পৃষ্ঠা লোড হচ্ছে…</p></main>}>
      <AdminOverview gate={path === '/qr-enty'} />
    </Suspense>
  </>
  return (
    <>
      <a className="skip" href="#main">মূল অংশে যান</a>
      <SiteHeader path={path} school={school} />
      {publicPreview && <div className="preview-ribbon">
        <div className="shell"><p><strong>পরীক্ষামূলক মোড।</strong> নমুনা তথ্য দেখানো হচ্ছে। কোনো ব্যক্তিগত তথ্য বা টাকা জমা দেবেন না।</p>
          <a href={`${path}?preview=0`}>লাইভ মোডে ফিরুন</a>
        </div>
      </div>}
      {registration ? <Registration /> :
        path === '/my-registration' ? <RegistrationLookup /> :
        path !== '/' ? <PortalPage path={path} /> : <main id="main" className="jubilee-home">
        <section className="hero jubilee-hero" aria-labelledby="welcome-heading">
          <div className="shell hero-layout">
            <div className="hero-intro">
              <p className="eyebrow">{school}</p>
              <h1 id="welcome-heading">শুভ রজতজয়ন্তী <span>২০২৭</span></h1>
              <p className="hero-copy">২৫ বছরের স্মৃতি, ভালোবাসা, বন্ধুত্ব ও গৌরবময় পথচলার এক অনন্য উদযাপন।</p>
              <div className="hero-actions">
                <a className="button" href="/registration">রেজিস্ট্রেশন করুন</a>
                <a className="button hero-secondary" href="/about">ইভেন্ট সম্পর্কে</a>
              </div>
            </div>
            <HomeUpdates />
          </div>
        </section>
        <div className="shell home-services">
          <nav className="service-strip" aria-label="রেজিস্ট্রেশনের সেবা">
            <a href="/my-registration"><strong>আমার রেজিস্ট্রেশন</strong><span>মোবাইল নম্বর দিয়ে খুঁজুন</span><b aria-hidden="true">→</b></a>
            <a href="/contact"><strong>যোগাযোগ</strong><span>আয়োজন কমিটির সঙ্গে যোগাযোগ করুন</span><b aria-hidden="true">→</b></a>
          </nav>
        </div>
        <section id="about" className="shell home-story">
          <div>
            <h2>২৫ বছরের স্মৃতি, একসাথে আগামীর পথে।</h2>
            <p>প্রাক্তন ও বর্তমান শিক্ষার্থী, শিক্ষক এবং শুভানুধ্যায়ীদের নিয়ে আমাদের রজতজয়ন্তীর আয়োজন। পুরোনো সহপাঠীদের সঙ্গে আবার দেখা হবে, ভাগ করে নেওয়া হবে বিদ্যালয়ের স্মৃতি।</p>
            <a className="form-link home-story-link" href="/about">আয়োজন সম্পর্কে জানুন <span aria-hidden="true">→</span></a>
          </div>
          <img src="/jubilee-logo.png" alt="" width={400} height={400} loading="lazy" />
        </section>
        <ContentFeed section="announcements" heading="সর্বশেষ ঘোষণা" empty="এখনো কোনো ঘোষণা প্রকাশিত হয়নি।" limit={3} hideWhenEmpty />
        <div className="shell home-facts jubilee-fact-grid"><JubileeFees /><JubileeInclusions /></div>
        <section className="shell home-links home-directory" aria-labelledby="explore">
          <h2 id="explore">আয়োজনের তথ্য ও স্মৃতি</h2>
          <div className="directory-grid">
            {directory.map(group => <section key={group.title} className="directory-group">
              <h3>{group.title}</h3>
              <ul>{group.links.map(([href, title, description]) => <li key={href}>
                <a className="directory-link" href={href}>
                  <strong>{title}</strong><span>{description}</span><b aria-hidden="true">→</b>
                </a>
              </li>)}</ul>
            </section>)}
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
            <a href="/registration">রেজিস্ট্রেশন</a><a href="/my-registration">আমার রেজিস্ট্রেশন</a>
            <a href="/contact">যোগাযোগ</a>
          </nav>
        </div>
      </footer>
    </>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
