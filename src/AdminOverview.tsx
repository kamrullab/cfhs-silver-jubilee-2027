import { useState } from 'react'
import { AdminLogin, AdminPayments } from './AdminPayments'
import type { AdminSession } from './AdminPayments'
import { AdminRegistrations } from './AdminRegistrations'
import { AdminReports } from './AdminReports'
import { AdminBatches } from './AdminBatches'
import { AdminEventSettings } from './AdminEventSettings'
import { AdminAttendance } from './AdminAttendance'
import './adminWorkspace.css'

type Area = 'reports' | 'registrations' | 'payments' | 'batches' | 'event' | 'attendance'

const areas: { key: Area; name: string; roles?: string[] }[] = [
  { key: 'reports', name: 'সারসংক্ষেপ' },
  { key: 'registrations', name: 'নিবন্ধন তালিকা', roles: ['registration_admin'] },
  { key: 'payments', name: 'পেমেন্ট পর্যালোচনা', roles: ['finance_admin'] },
  { key: 'batches', name: 'ব্যাচ ব্যবস্থাপনা', roles: ['registration_admin'] },
  { key: 'event', name: 'অনুষ্ঠান সেটিংস', roles: ['event_manager', 'finance_admin'] },
  { key: 'attendance', name: 'উপস্থিতি ও চেক-ইন', roles: ['event_manager'] },
]

const roleLabels: Record<string, string> = {
  super_admin: 'সুপার অ্যাডমিন',
  registration_admin: 'নিবন্ধন অ্যাডমিন',
  finance_admin: 'অর্থ ব্যবস্থাপক',
  event_manager: 'অনুষ্ঠান ব্যবস্থাপক',
}

function WorkspaceBrand() {
  return <a className="workspace-brand" href="/" aria-label="বিদ্যালয়ের ওয়েবসাইটে ফিরুন">
    <span className="workspace-mark" aria-hidden="true">২৫</span>
    <span>চর ফকিরা উচ্চ বিদ্যালয়<small>রজতজয়ন্তী ২০২৭</small></span>
  </a>
}

export function AdminOverview() {
  const [active, setActive] = useState<Area>('reports')
  const [session, setSession] = useState<AdminSession>()
  const [initialBatch, setInitialBatch] = useState<number>()

  if (!session) return <main id="main" className="workspace-signin">
    <div className="signin-layout">
      <div className="signin-identity">
        <WorkspaceBrand />
        <h1>আয়োজন<br className="signin-title-break" /> ব্যবস্থাপনা</h1>
        <p>নিবন্ধন, পেমেন্ট ও উপস্থিতি পরিচালনার জন্য আয়োজকের অ্যাকাউন্ট ব্যবহার করুন।</p>
      </div>
      <section className="signin-form-panel" aria-labelledby="signin-title">
        <h2 id="signin-title">অ্যাডমিন লগইন</h2>
        <AdminLogin onLogin={value => { setSession(value); setActive('reports') }} />
      </section>
    </div>
  </main>

  const allowed = areas.filter(area => !area.roles || session.role === 'super_admin' || area.roles.includes(session.role))
  const current = allowed.find(area => area.key === active) ?? allowed[0]
  const openBatch = (id: number) => { setInitialBatch(id); setActive('registrations') }
  const logout = () => { setSession(undefined); setActive('reports'); setInitialBatch(undefined) }
  let content
  switch (current.key) {
    case 'registrations': content = <AdminRegistrations session={session} initialBatch={initialBatch} />; break
    case 'payments': content = <AdminPayments session={session} />; break
    case 'batches': content = <AdminBatches session={session} openBatch={openBatch} />; break
    case 'event': content = <AdminEventSettings session={session} />; break
    case 'attendance': content = <AdminAttendance session={session} />; break
    default: content = <AdminReports session={session} openBatch={openBatch} />
  }

  return <main id="main" className="workspace-admin">
    <aside className="workspace-rail">
      <WorkspaceBrand />
      <nav aria-label="ব্যবস্থাপনার বিভাগ" className="workspace-nav">
        {allowed.map(area => <button type="button" key={area.key} aria-pressed={current.key === area.key}
          onClick={() => { if (current.key !== area.key) setInitialBatch(undefined); setActive(area.key) }}>
          {area.name}
        </button>)}
      </nav>
    </aside>
    <div className="workspace-main">
      <header className="workspace-toolbar">
        <h1>আয়োজন ব্যবস্থাপনা</h1>
        <div><span>{roleLabels[session.role] ?? 'অ্যাডমিন'}</span>
          <button type="button" onClick={logout}>লগআউট</button></div>
      </header>
      <section className="workspace-content" aria-labelledby="admin-section-title">{content}</section>
    </div>
  </main>
}
