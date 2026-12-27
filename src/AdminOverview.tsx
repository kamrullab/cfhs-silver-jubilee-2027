import { useEffect, useState } from 'react'
import { AdminLogin, AdminPayments } from './AdminPayments'
import { useAdminSession } from './adminSession'
import { AdminRegistrations } from './AdminRegistrations'
import { AdminReports } from './AdminReports'
import { AdminBatches } from './AdminBatches'
import { AdminEventSettings, eventSections } from './AdminEventSettings'
import { isPortalSection, portalSections } from './portalSections'
import { AdminPortal } from './AdminPortal'
import { AdminAttendance } from './AdminAttendance'
import { GateCheckIn } from './GateCheckIn'
import './adminWorkspace.css'

type Area = 'reports' | 'registrations' | 'payments' | 'batches' | 'event' | 'attendance' | 'portal'

const areas: { key: Area; name: string; roles?: string[] }[] = [
  { key: 'reports', name: 'ড্যাশবোর্ড' },
  { key: 'registrations', name: 'রেজিস্ট্রেশন লিস্ট', roles: ['registration_admin'] },
  { key: 'payments', name: 'পেমেন্ট রিভিউ', roles: ['finance_admin'] },
  { key: 'batches', name: 'ব্যাচ ম্যানেজমেন্ট', roles: ['registration_admin'] },
  { key: 'event', name: 'ইভেন্ট সেটিংস', roles: ['event_manager', 'finance_admin'] },
  { key: 'portal', name: 'ওয়েবসাইট কনটেন্ট', roles: ['event_manager'] },
  { key: 'attendance', name: 'কিউআর চেক-ইন', roles: ['event_manager'] },
]

const sectionIcons: Record<Area, string> = {
  reports: '▦', registrations: '▤', payments: '৳', batches: '▥', event: '⚙', attendance: '⊞', portal: '◫',
}

const roleLabels: Record<string, string> = {
  super_admin: 'সুপার অ্যাডমিন',
  registration_admin: 'রেজিস্ট্রেশন অ্যাডমিন',
  finance_admin: 'ফাইন্যান্স অ্যাডমিন',
  event_manager: 'ইভেন্ট ম্যানেজার',
}

function WorkspaceBrand() {
  return <a className="workspace-brand" href="/" aria-label="বিদ্যালয়ের ওয়েবসাইটে ফিরুন">
    <img className="workspace-mark" src="/jubilee-logo.png" alt="" width="42" height="42" />
    <span>চর ফকিরা উচ্চ বিদ্যালয়<small>রজতজয়ন্তী ২০২৭</small></span>
  </a>
}

export function AdminOverview({ gate = false }: { gate?: boolean }) {
  const [route, setRoute] = useState(() => window.location.hash.slice(1))
  const [areaKey, subpage] = route.split('/')
  useEffect(() => {
    const sync = () => setRoute(window.location.hash.slice(1))
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])
  const navigate = (target: string) => {
    window.history.pushState(null, '', '#' + target)
    setRoute(target)
  }
  const { session, setSession, error, signingOut, logout, retrySession } = useAdminSession()
  const [gateVersion, setGateVersion] = useState(0)
  const [initialBatch, setInitialBatch] = useState<number>()

  if (session === undefined) return <main id="main" className="workspace-signin">
    <section className="workspace-session" aria-label="অ্যাডমিন সেশন">
      <img src="/jubilee-logo.png" alt="" width="42" height="42" />
      {error ? <><p role="alert">{error}</p><button className="button" onClick={retrySession}>আবার চেষ্টা করুন</button></>
        : <p role="status">অ্যাডমিন প্যানেল খুলছে…</p>}
    </section>
  </main>

  if (!session) return <main id="main" className="workspace-signin">
    <div className="signin-layout">
      <div className="signin-identity">
        <WorkspaceBrand />
        <h1>{gate ? 'QR চেক-ইন' : 'অ্যাডমিন প্যানেল'}</h1>
        <p>{gate ? 'চেক-ইনের জন্য আয়োজকের অ্যাকাউন্ট দিয়ে লগইন করুন।' : 'রেজিস্ট্রেশন, পেমেন্ট ও চেক-ইন ম্যানেজ করতে অ্যাডমিন অ্যাকাউন্ট দিয়ে লগইন করুন।'}</p>
      </div>
      <section className="signin-form-panel" aria-labelledby="signin-title">
        <h2 id="signin-title">অ্যাডমিন লগইন</h2>
        <AdminLogin onLogin={setSession} />
      </section>
    </div>
  </main>

  const allowed = areas.filter(area => !area.roles || session.role === 'super_admin' || area.roles.includes(session.role))
  const current = allowed.find(area => area.key === areaKey) ?? allowed[0]
  const openBatch = (id: number) => { setInitialBatch(id); navigate('registrations') }
  const signOut = async () => {
    if (await logout()) { navigate('reports'); setInitialBatch(undefined) }
  }
  if (gate) return <main id="main" className="workspace-admin gate-workspace">
    <div className="shell gate-shell">
      <header className="gate-heading"><div><WorkspaceBrand /><h1>QR চেক-ইন</h1></div>
        <button type="button" className="form-link" onClick={signOut} disabled={signingOut}>লগআউট</button>
      </header>
      {error && <p className="form-error" role="alert">{error}</p>}
      {['super_admin', 'event_manager'].includes(session.role)
        ? <GateCheckIn session={session} />
        : <p role="alert">এই অ্যাকাউন্ট দিয়ে চেক-ইন করা যাবে না।</p>}
    </div>
  </main>
  const eventLinks = eventSections.filter(([key]) => session.role === 'super_admin' ||
    (key === 'event' ? session.role === 'event_manager' : session.role === 'finance_admin'))
  const eventSection = eventLinks.find(([key]) => key === subpage)?.[0]
  const portalSection = isPortalSection(subpage) ? subpage : undefined
  let content
  switch (current.key) {
    case 'registrations': content = <AdminRegistrations session={session} initialBatch={initialBatch} />; break
    case 'payments': content = <AdminPayments key={subpage} session={session} registrationId={subpage && /^[1-9]\d{0,15}$/.test(subpage) ? subpage : undefined} />; break
    case 'batches': content = <AdminBatches session={session} openBatch={openBatch} />; break
    case 'event': content = <AdminEventSettings key={eventSection} session={session} initialSection={eventSection} onSectionChange={section => navigate('event/' + section)} />; break
    case 'portal': content = <AdminPortal key={portalSection} session={session} initialSection={portalSection} onSectionChange={section => navigate('portal/' + section)} />; break
    case 'attendance': content = <div className="admin-report"><GateCheckIn session={session} onCheckIn={() => setGateVersion(value => value + 1)} /><AdminAttendance session={session} gateVersion={gateVersion} /></div>; break
    default: content = <AdminReports session={session} openBatch={openBatch} />
  }

  return <main id="main" className="workspace-admin">
    <aside className="workspace-rail">
      <WorkspaceBrand />
      <nav aria-label="অ্যাডমিন নেভিগেশন" className="workspace-nav">
        {allowed.map(area => <div className="workspace-nav-group" key={area.key}>
          <button type="button" aria-pressed={current.key === area.key}
            onClick={() => { if (current.key !== area.key) setInitialBatch(undefined); navigate(area.key) }}>
            <span className="workspace-nav-icon" aria-hidden="true">{sectionIcons[area.key]}</span>{area.name}
          </button>
          {current.key === area.key && area.key === 'event' && <div className="workspace-subnav">
            {eventLinks.map(([key, label]) => <a key={key} href={'#event/' + key} aria-current={(eventSection ?? eventLinks[0]?.[0]) === key ? 'page' : undefined}>{label}</a>)}
          </div>}
          {current.key === area.key && area.key === 'portal' && <div className="workspace-subnav">
            {Object.entries(portalSections).map(([key, label]) => <a key={key} href={'#portal/' + key} aria-current={(portalSection ?? 'home') === key ? 'page' : undefined}>{label}</a>)}
          </div>}
        </div>)}
        <div className="workspace-shortcuts">
          {allowed.some(area => area.key === 'attendance') && <a href="/qr-enty">↗ প্রবেশ ডেস্ক</a>}
          <a href="/" target="_blank" rel="noreferrer">↗ ওয়েবসাইট দেখুন</a>
        </div>
      </nav>
    </aside>
    <div className="workspace-main">
      <header className="workspace-toolbar">
        <h1>{current.name}</h1>
        <div className="workspace-toolbar-actions">
          <span>{roleLabels[session.role] ?? 'অ্যাডমিন'}</span>
          <button type="button" onClick={signOut} disabled={signingOut}>লগআউট</button></div>
      </header>
      <section className="workspace-content" aria-label={current.name}>
        {error && <p className="form-error" role="alert">{error}</p>}
        {current.key === 'reports' && <nav className="workspace-dashboard-links notice" aria-label="ড্যাশবোর্ডের দ্রুত কাজ">
          {allowed.some(area => area.key === 'registrations') && <a className="form-link" href="#registrations">রেজিস্ট্রেশন খুঁজুন</a>}
          {allowed.some(area => area.key === 'payments') && <a className="form-link" href="#payments">পেমেন্ট রিভিউ</a>}
          {allowed.some(area => area.key === 'portal') && <>
            <a className="form-link" href="#portal/school-info">বিদ্যালয়ের আর্কাইভ সম্পাদনা</a>
            <a className="form-link" href="#portal/souvenir">স্মরণিকার বিষয়সূচি সম্পাদনা</a>
          </>}
          {allowed.some(area => area.key === 'attendance') && <a className="form-link" href="/qr-enty">প্রবেশ ডেস্ক খুলুন</a>}
        </nav>}
        {content}
      </section>
    </div>
  </main>
}
