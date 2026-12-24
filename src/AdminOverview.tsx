import { useState } from 'react'
import { AdminLogin, AdminPayments } from './AdminPayments'
import type { AdminSession } from './AdminPayments'
import { AdminRegistrations } from './AdminRegistrations'
import { AdminReports } from './AdminReports'
import { AdminBatches } from './AdminBatches'
import { AdminEventSettings } from './AdminEventSettings'
import { AdminAttendance } from './AdminAttendance'

const areas = [
  { key: 'registrations', title: 'নিবন্ধন', intro: 'অংশগ্রহণকারী, অতিথি ও ব্যাচ অনুযায়ী নিবন্ধনের তালিকা।', columns: ['নিবন্ধন আইডি', 'নাম', 'ব্যাচ', 'অতিথি', 'পেমেন্ট'] },
  { key: 'payments', title: 'পেমেন্ট', intro: 'জমা দেওয়া প্রমাণ, লেনদেন যাচাই ও আর্থিক হিসাব।', columns: ['নিবন্ধন আইডি', 'মাধ্যম', 'লেনদেন আইডি', 'পরিমাণ', 'অবস্থা'] },
  { key: 'event', title: 'অনুষ্ঠান', intro: 'সময়, নিবন্ধনের ফি, পেমেন্ট মাধ্যম ও ঘোষণা।', columns: ['সেটিংস', 'বর্তমান মান'] },
  { key: 'delivery', title: 'কার্ড ও ইমেইল', intro: 'নিবন্ধন কার্ড এবং নিশ্চিতকরণ ইমেইলের অবস্থা।', columns: ['নিবন্ধন আইডি', 'কার্ড', 'ইমেইল', 'সর্বশেষ চেষ্টা'] },
  { key: 'content', title: 'প্রকাশনা', intro: 'ছবি, স্মৃতিচারণ, শুভেচ্ছাবার্তা ও স্পন্সরের তথ্য।', columns: ['শিরোনাম', 'ধরন', 'প্রকাশের অবস্থা'] },
  { key: 'attendance', title: 'উপস্থিতি', intro: 'QR প্রবেশ, অতিথি, টি-শার্ট ও খাবার বিতরণ।', columns: ['নিবন্ধন আইডি', 'প্রবেশ', 'টি-শার্ট', 'খাবার'] },
] as const

function StatusFilter() {
  return <label className="form-field">পেমেন্টের অবস্থা
    <select disabled><option>সব অবস্থা</option><option>তথ্য জমা হয়েছে</option>
      <option>যাচাই বাকি</option><option>যাচাই হয়েছে</option><option>পেমেন্টে সমস্যা</option>
    </select>
  </label>
}

export function AdminOverview() {
  const [active, setActive] = useState<(typeof areas)[number]['key'] | 'reports' | 'batches'>('reports')
  const [session, setSession] = useState<AdminSession>()
  const [reportBatch, setReportBatch] = useState<number>()
  const section = areas.find(area => area.key === active) ?? areas[0]
  const canReview = session?.role === 'super_admin' || session?.role === 'finance_admin'
  const canList = session?.role === 'super_admin' || session?.role === 'registration_admin'
  const canConfigure = session?.role === 'super_admin' || session?.role === 'event_manager' || session?.role === 'finance_admin'
  const canCheckIn = session?.role === 'super_admin' || session?.role === 'event_manager'
  return <main id="main" className="portal-page">
    <div className="page-banner"><div className="shell">
      <a className="page-crumb" href="/">প্রচ্ছদ</a>
      <h1>আয়োজন ব্যবস্থাপনা</h1>
      <p>চর ফকিরা উচ্চ বিদ্যালয় রজতজয়ন্তী ২০২৭</p>
    </div></div>
    <div className="shell page-body admin-layout">
      <aside className="notice admin-side">
        <h2>আয়োজকের প্রবেশ</h2>
        {session ? <div className="admin-fields">
          <p>অ্যাডমিন হিসেবে প্রবেশ করেছেন।</p>
          <button className="button" type="button" onClick={() => { setSession(undefined); setActive('reports'); setReportBatch(undefined) }}>বের হয়ে যান</button>
        </div> : <AdminLogin onLogin={value => { setSession(value); setActive('reports') }} />}
      </aside>
      <section aria-labelledby="admin-section-title" className="admin-content">
        <nav className="admin-sections" aria-label="ব্যবস্থাপনার বিভাগ">
          <button type="button" aria-pressed={active === 'reports'} onClick={() => setActive('reports')}>ড্যাশবোর্ড</button>
          <button type="button" aria-pressed={active === 'batches'} onClick={() => setActive('batches')}>ব্যাচ</button>
          {areas.map(area => <button key={area.key} type="button"
            aria-pressed={active === area.key} onClick={() => { if (active !== area.key) setReportBatch(undefined); setActive(area.key) }}>{area.title}</button>)}
        </nav>
        {active === 'reports' ? session
          ? <AdminReports session={session} openBatch={id => { setReportBatch(id); setActive('registrations') }} />
          : <div className="notice admin-panel"><h2 id="admin-section-title">ড্যাশবোর্ড ও রিপোর্ট</h2><p>রিপোর্ট দেখতে অনুমোদিত অ্যাকাউন্ট দিয়ে প্রবেশ করুন।</p></div>
          : active === 'batches' ? session && canList
            ? <AdminBatches session={session} openBatch={id => { setReportBatch(id); setActive('registrations') }} />
            : <div className="notice admin-panel"><h2 id="admin-section-title">ব্যাচ ব্যবস্থাপনা</h2>
              <p>{session ? 'এই অ্যাকাউন্টে ব্যাচ ব্যবস্থাপনার অনুমতি নেই।' : 'ব্যাচ ব্যবস্থাপনার জন্য অনুমোদিত অ্যাকাউন্ট দিয়ে প্রবেশ করুন।'}</p></div>
          : active === 'event' ? session && canConfigure
            ? <AdminEventSettings session={session} />
            : <div className="notice admin-panel"><h2 id="admin-section-title">অনুষ্ঠান সেটিংস</h2>
              <p>{session ? 'এই অ্যাকাউন্টে অনুষ্ঠান সেটিংসের অনুমতি নেই।' : 'সেটিংস পরিচালনার জন্য প্রবেশ করুন।'}</p></div>
          : active === 'attendance' ? session && canCheckIn
            ? <AdminAttendance session={session} />
            : <div className="notice admin-panel"><h2 id="admin-section-title">উপস্থিতি ও QR চেক-ইন</h2>
              <p>{session ? 'এই অ্যাকাউন্টে চেক-ইনের অনুমতি নেই।' : 'চেক-ইন পরিচালনার জন্য প্রবেশ করুন।'}</p></div>
          : active === 'payments' && session && canReview ? <AdminPayments session={session} /> :
          active === 'registrations' && session && canList ? <AdminRegistrations session={session} initialBatch={reportBatch} /> : <div className="notice admin-panel">
          <h2 id="admin-section-title">{section.title}</h2>
          <p>{section.intro}</p>
          {active === 'registrations' && <div className="admin-filters">
            <label className="form-field">নিবন্ধন খুঁজুন<input type="search" placeholder="নাম, মোবাইল বা নিবন্ধন আইডি" disabled /></label>
            <label className="form-field">ব্যাচ<select disabled><option>সব ব্যাচ</option></select></label>
            <StatusFilter />
          </div>}
          {active === 'payments' && <div className="admin-filters">
            <label className="form-field">পেমেন্ট মাধ্যম
              <select disabled><option>সব মাধ্যম</option><option>বিকাশ</option><option>নগদ</option><option>রকেট</option><option>ব্যাংক ট্রান্সফার</option></select>
            </label>
            <StatusFilter />
          </div>}
          <div className="admin-table-scroll">
            <table className="admin-table">
              <caption className="sr-only">{section.title} তালিকা</caption>
              <thead><tr>{section.columns.map(column => <th scope="col" key={column}>{column}</th>)}</tr></thead>
              <tbody><tr><td colSpan={section.columns.length}>{active === 'payments'
                ? session ? 'এই অ্যাকাউন্টে পেমেন্ট পর্যালোচনার অনুমতি নেই।' : 'পেমেন্ট দেখতে অনুমোদিত অ্যাকাউন্ট দিয়ে প্রবেশ করুন।'
                : active === 'registrations'
                  ? session ? 'এই অ্যাকাউন্টে নিবন্ধন দেখার অনুমতি নেই।' : 'নিবন্ধন দেখতে অনুমোদিত অ্যাকাউন্ট দিয়ে প্রবেশ করুন।'
                  : 'এই বিভাগের ব্যবস্থাপনা এখনো চালু হয়নি।'}</td></tr></tbody>
            </table>
          </div>
          {active === 'payments' && <section className="admin-review" aria-labelledby="payment-review">
            <h3 id="payment-review">পেমেন্ট পর্যালোচনা</h3>
            <p>রেকর্ড নির্বাচন করলে লেনদেন আইডি, জমা দেওয়া প্রমাণ ও পেমেন্টের ইতিহাস দেখা যাবে।</p>
            <label className="form-field">অভ্যন্তরীণ মন্তব্য<textarea disabled rows={2} /></label>
            <div className="flex flex-wrap gap-3">
              <button className="button" type="button" disabled>পেমেন্ট যাচাই করুন</button>
              <button className="button" type="button" disabled>পেমেন্ট প্রত্যাখ্যান করুন</button>
            </div>
          </section>}
        </div>}
      </section>
    </div>
  </main>
}
