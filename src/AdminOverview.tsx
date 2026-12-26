import { useState } from 'react'
import { AdminLogin, AdminPayments } from './AdminPayments'
import type { AdminSession } from './AdminPayments'
import { AdminRegistrations } from './AdminRegistrations'
import { AdminReports } from './AdminReports'
import { AdminBatches } from './AdminBatches'
import { AdminEventSettings } from './AdminEventSettings'
import { AdminAttendance } from './AdminAttendance'
import { GateCheckIn } from './GateCheckIn'
import './adminWorkspace.css'

type Area = 'reports' | 'registrations' | 'payments' | 'batches' | 'event' | 'attendance'

const areas: { key: Area; name: string; roles?: string[] }[] = [
  { key: 'reports', name: 'ড্যাশবোর্ড' },
  { key: 'registrations', name: 'রেজিস্ট্রেশন লিস্ট', roles: ['registration_admin'] },
  { key: 'payments', name: 'পেমেন্ট রিভিউ', roles: ['finance_admin'] },
  { key: 'batches', name: 'ব্যাচ ম্যানেজমেন্ট', roles: ['registration_admin'] },
  { key: 'event', name: 'ইভেন্ট সেটিংস', roles: ['event_manager', 'finance_admin'] },
  { key: 'attendance', name: 'কিউআর চেক-ইন', roles: ['event_manager'] },
]

const roleLabels: Record<string, string> = {
  super_admin: 'সুপার অ্যাডমিন',
  registration_admin: 'রেজিস্ট্রেশন অ্যাডমিন',
  finance_admin: 'ফাইন্যান্স অ্যাডমিন',
  event_manager: 'ইভেন্ট ম্যানেজার',
}

function WorkspaceBrand() {
  return <a className="workspace-brand" href="/" aria-label="বিদ্যালয়ের ওয়েবসাইটে ফিরুন">
    <span className="workspace-mark" aria-hidden="true">২৫</span>
    <span>চর ফকিরা উচ্চ বিদ্যালয়<small>রজতজয়ন্তী ২০২৭</small></span>
  </a>
}

export function AdminOverview({ gate = false }: { gate?: boolean }) {
  const [active, setActive] = useState<Area>('reports')
  const [session, setSession] = useState<AdminSession>()
  const [initialBatch, setInitialBatch] = useState<number>()

  if (!session) return <main id="main" className="workspace-signin">
    <div className="signin-layout">
      <div className="signin-identity">
        <WorkspaceBrand />
        <h1>{gate ? 'QR চেক-ইন' : 'অ্যাডমিন প্যানেল'}</h1>
        <p>{gate ? 'চেক-ইনের জন্য আয়োজকের অ্যাকাউন্ট দিয়ে লগইন করুন।' : 'রেজিস্ট্রেশন, পেমেন্ট ও চেক-ইন ম্যানেজ করতে অ্যাডমিন অ্যাকাউন্ট দিয়ে লগইন করুন।'}</p>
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
  if (gate) return <main id="main" className="workspace-admin gate-workspace">
    <div className="shell gate-shell">
      <header className="gate-heading"><div><WorkspaceBrand /><h1>QR চেক-ইন</h1></div>
        <button type="button" className="form-link" onClick={logout}>লগআউট</button>
      </header>
      {['super_admin', 'event_manager'].includes(session.role)
        ? <GateCheckIn session={session} />
        : <p role="alert">এই অ্যাকাউন্ট দিয়ে চেক-ইন করা যাবে না।</p>}
    </div>
  </main>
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
      <nav aria-label="অ্যাডমিন নেভিগেশন" className="workspace-nav">
        {allowed.map(area => <button type="button" key={area.key} aria-pressed={current.key === area.key}
          onClick={() => { if (current.key !== area.key) setInitialBatch(undefined); setActive(area.key) }}>
          {area.name}
        </button>)}
      </nav>
    </aside>
    <div className="workspace-main">
      <header className="workspace-toolbar">
        <h1>অ্যাডমিন প্যানেল</h1>
        <div><span>{roleLabels[session.role] ?? 'অ্যাডমিন'}</span>
          <button type="button" onClick={logout}>লগআউট</button></div>
      </header>
      <section className="workspace-content" aria-labelledby="admin-section-title">{content}</section>
    </div>
  </main>
}
