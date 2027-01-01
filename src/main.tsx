import { createRoot } from 'react-dom/client'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Registration } from './Registration'
import { PortalPage, publicPageTitle } from './PortalPages'
import { SiteHeader } from './SiteHeader'
import { RegistrationLookup } from './RegistrationLookup'
import { BatchSummary, ContentFeed, RegistrationCountdown, PortalContacts, useHomeContent, useInclusions } from './PortalContent'
import { formatRegistrationDeadline } from './registrationDeadline'
import { publicPreview } from './publicPreview'
import { JubileeFees, JubileeInclusions } from './JubileeDetails'
import './styles.css'
import './publicPages.css'

const school = 'চর ফকিরা উচ্চ বিদ্যালয়'
const AdminOverview = lazy(() => import('./AdminOverview').then(module => ({ default: module.AdminOverview })))
const AdminPasswordReset = lazy(() => import('./AdminPasswordReset').then(module => ({ default: module.AdminPasswordReset })))
const directory = [
  { title: 'অংশগ্রহণ ও সহায়তা', links: [
    ['/batches', 'ব্যাচভিত্তিক রেজিস্ট্রেশন', 'পাসের সাল দিয়ে ব্যাচ খুঁজুন'],
    ['/sponsors', 'স্পন্সর ও ডোনেশন', 'আয়োজনে সহযোগিতার তথ্য'],
    ['/contact', 'যোগাযোগ', 'আয়োজন কমিটির সঙ্গে যোগাযোগ'],
  ] },
  { title: 'স্মৃতি ও শুভেচ্ছা', links: [
    ['/school-archive', 'বিদ্যালয়ের আর্কাইভ', 'প্রধান শিক্ষক ও আজীবন দাতা সদস্যদের তালিকা'],
    ['/souvenir', 'রজতজয়ন্তীর স্মরণিকা', 'স্মরণিকার প্রস্তাবিত বিষয়সূচি'],
    ['/gallery', 'স্মৃতির গ্যালারি', 'বিদ্যালয় ও পুনর্মিলনের ছবি'],
    ['/memories', '২৫ বছরের স্মৃতিচারণ', 'বিদ্যালয়ের পথচলা ও প্রাক্তনদের স্মৃতি'],
    ['/guestbook', 'গেস্টবুক', 'বিদ্যালয়ের জন্য প্রকাশিত শুভেচ্ছা'],
  ] },
]

function HomeUpdates({ fields, open: registration, deadline, opensAt, status, unavailable }: ReturnType<typeof useHomeContent>) {
  const onlineStatus = publicPreview ? 'পরীক্ষার জন্য খোলা'
    : status === 'scheduled' ? 'শিগগিরই শুরু হবে'
    : status === 'ended' ? 'সময়সীমা শেষ'
    : registration === true ? 'খোলা আছে'
    : registration === false ? 'বন্ধ আছে'
    : unavailable ? 'অবস্থা জানা যাচ্ছে না' : ''
  return <section id="updates" className="home-update" aria-labelledby="event-info">
    <div className="home-update-heading">
      <h2 id="event-info">অনুষ্ঠানের তথ্য</h2>
      <img src="/jubilee-logo.png" alt="" width={400} height={400} />
    </div>
    <RegistrationCountdown status={status} deadline={deadline} opensAt={opensAt} />
    <dl className="event-overview">
      {fields.dates && <div><dt>অনুষ্ঠান</dt><dd>{fields.dates.title}</dd></div>}
      {fields.venue && <div><dt>ভেন্যু</dt><dd>{fields.venue.title}</dd></div>}
      <div><dt>অনলাইন রেজিস্ট্রেশন</dt><dd className="online-registration-status" role="status">
        {onlineStatus && <span className={registration ? 'event-live-tag registration-live-tag' : undefined}>{onlineStatus}</span>}
      </dd></div>
      {status === 'scheduled' && opensAt && <div><dt>রেজিস্ট্রেশন শুরু</dt><dd><time dateTime={opensAt}>{formatRegistrationDeadline(opensAt)}</time></dd></div>}
      {deadline && <div><dt>রেজিস্ট্রেশনের শেষ তারিখ</dt><dd><time dateTime={deadline}>{formatRegistrationDeadline(deadline)}</time></dd></div>}
    </dl>
    <a className="event-schedule-link" href="/schedule">সময়সূচি দেখুন <span aria-hidden="true">→</span></a>
    {fields.welcome && <JubileeWelcome status={status} deadline={deadline} opensAt={opensAt} title={fields.welcome.title} dates={fields.dates?.title} venue={fields.venue?.title} />}
  </section>
}

function JubileeWelcome({ status, deadline, opensAt, title, dates, venue }: Pick<ReturnType<typeof useHomeContent>, 'status' | 'deadline' | 'opensAt'> & { title: string; dates?: string; venue?: string }) {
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
    <h2 id="jubilee-welcome-title">{title}</h2>
    <p id="jubilee-welcome-details">{dates}<br />{venue}</p>
    {open && <RegistrationCountdown status={status} deadline={deadline} opensAt={opensAt} />}
    <div className="jubilee-welcome-actions">
      <a href={status === 'ended' ? '/my-registration' : '/registration'}>{status === 'ended' ? 'আমার রেজিস্ট্রেশন খুঁজুন' : status === 'closed' || status === 'scheduled' ? 'রেজিস্ট্রেশনের তথ্য দেখুন' : 'রেজিস্ট্রেশন করুন'} <span aria-hidden="true">→</span></a>
      <a href="/schedule">সময়সূচি দেখুন</a>
    </div>
  </dialog>
}

function Home() {
  const content = useHomeContent()
  const { fields } = content
  const inclusions = useInclusions()
  const headline = fields.hero?.title ?? school
  const year = headline.match(/^(.*?)\s+([০-৯0-9]{4})$/)
  return <main id="main" className="jubilee-home">
        <section className="hero jubilee-hero" aria-labelledby="welcome-heading">
          <div className="shell hero-layout">
            <div className="hero-intro">
              <p className="eyebrow">{school}</p>
              <h1 id="welcome-heading">{year ? <>{year[1]} <span>{year[2]}</span></> : headline}</h1>
              {fields.hero?.description && <p className="hero-copy">{fields.hero.description}</p>}
              <div className="hero-actions">
                <a className="button" href={content.status === 'ended' ? '/my-registration' : '/registration'}>
                  {content.status === 'ended' ? 'আমার রেজিস্ট্রেশন খুঁজুন' : content.status === 'scheduled' ? 'রেজিস্ট্রেশনের সময় দেখুন' : 'রেজিস্ট্রেশন করুন'}
                </a>
                <a className="button hero-secondary" href="/about">ইভেন্ট সম্পর্কে</a>
              </div>
            </div>
            <HomeUpdates {...content} />
          </div>
        </section>
        <div className="shell home-services">
          <nav className="service-strip" aria-label="রেজিস্ট্রেশনের সেবা">
            <a href="/my-registration"><strong>আমার রেজিস্ট্রেশন</strong><span>মোবাইল নম্বর দিয়ে খুঁজুন</span><b aria-hidden="true">→</b></a>
            <a href="/contact"><strong>যোগাযোগ</strong><span>আয়োজন কমিটির সঙ্গে যোগাযোগ করুন</span><b aria-hidden="true">→</b></a>
          </nav>
        </div>
        {fields.story && <section id="about" className="shell home-story">
          <div>
            <h2>{fields.story.title}</h2>
            <p>{fields.story.description}</p>
            <a className="form-link home-story-link" href="/about">আয়োজন সম্পর্কে জানুন <span aria-hidden="true">→</span></a>
          </div>
          <img src="/jubilee-logo.png" alt="" width={400} height={400} loading="lazy" />
        </section>}
        <ContentFeed section="announcements" heading="সর্বশেষ ঘোষণা" empty="এখনো কোনো ঘোষণা প্রকাশিত হয়নি।" limit={3} hideWhenEmpty />
        <div className="shell home-facts jubilee-fact-grid">{content.fees?.length ? <JubileeFees entries={content.fees} /> : null}<JubileeInclusions items={inclusions ?? []} /></div>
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
        <PortalContacts home />
        <ContentFeed heading="কমিটির অন্যান্য তথ্য" section="contact" empty="কমিটির যোগাযোগের তথ্য প্রকাশের অপেক্ষায়।" limit={2} hideWhenEmpty />
      </main>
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
    if (path !== '/') document.title = `${path === '/admin/reset-password' ? 'অ্যাডমিন পাসওয়ার্ড রিসেট' : publicPageTitle(path)} | ${school}`
  }, [path, requestedPath])
  if (path === '/admin/reset-password') return <main id="main" className="reset-page">
    <Suspense fallback={null}><AdminPasswordReset /></Suspense>
  </main>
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
        path !== '/' ? <PortalPage path={path} /> : <Home />}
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
