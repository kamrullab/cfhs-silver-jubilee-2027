import { useEffect, useState } from 'react'
import type { AdminSession } from './AdminPayments'
import { exportRegistrationRows } from './registrationExport'

type Batch = {
  id: number | null; passing_year: number | null; active: boolean | null; registrations: number
  unique_mobiles: number; guests: number; verified: number; verified_minor: number | null; pending_minor: number | null
}
type Shirt = { batch_id: number | null; shirt_size: string; participants: number; guests: number }
type Report = {
  totals: Omit<Batch, 'id' | 'passing_year' | 'active'> & { submitted: number; unverified: number; rejected: number }
  batches: Batch[]
  shirts: Shirt[]
}
const count = new Intl.NumberFormat('bn-BD')
const year = new Intl.NumberFormat('bn-BD', { useGrouping: false })
const currency = new Intl.NumberFormat('bn-BD', { style: 'currency', currency: 'BDT', minimumFractionDigits: 0 })
const sizes = ['S', 'M', 'L', 'XL', 'XXL', 'XXXL']
const batchName = (batch: Batch) => batch.passing_year === null ? 'ব্যাচ ছাড়া' : year.format(batch.passing_year)
const batchKey = (batch: Batch) => batch.id === null ? 'none' : String(batch.id)

export function AdminReports({ session, openBatch }: { session: AdminSession; openBatch: (id: number) => void }) {
  const [report, setReport] = useState<Report>()
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [scope, setScope] = useState('all')
  const [working, setWorking] = useState(false)
  const [exportMessage, setExportMessage] = useState('')
  const canOpenBatch = session.role === 'super_admin' || session.role === 'registration_admin'

  useEffect(() => {
    const controller = new AbortController()
    setReport(undefined)
    setError('')
    fetch('/api/admin/reports', { headers: { Authorization: `Bearer ${session.token}` }, signal: controller.signal })
      .then(async response => {
        const data = await response.json() as Report & { message?: string }
        if (controller.signal.aborted) return
        if (!response.ok) setError(data.message ?? 'রিপোর্ট পাওয়া যায়নি।')
        else setReport(data)
      })
      .catch(() => { if (!controller.signal.aborted) setError('রিপোর্ট পাওয়া যায়নি। পরে আবার চেষ্টা করুন।') })
    return () => controller.abort()
  }, [session.token, attempt])

  if (!report) return <section className="notice admin-panel">
    <h2 id="admin-section-title">ড্যাশবোর্ড ও রিপোর্ট</h2>
    {error ? <><p className="form-error" role="alert">{error}</p>
      <button className="form-link" type="button" onClick={() => setAttempt(value => value + 1)}>আবার চেষ্টা করুন</button></>
      : <p role="status">রিপোর্ট লোড হচ্ছে…</p>}
  </section>

  const { totals } = report
  const finance = totals.verified_minor !== null && totals.pending_minor !== null
  const max = Math.max(1, ...report.batches.map(batch => batch.registrations))
  const batches = report.batches.filter(batch => scope === 'all' || batchKey(batch) === scope)
  function shirtsFor(filter: (shirt: Shirt) => boolean) {
    const bySize = new Map<string, { participants: number; guests: number }>()
    for (const shirt of report!.shirts) {
      if (!filter(shirt)) continue
      const total = bySize.get(shirt.shirt_size) ?? { participants: 0, guests: 0 }
      total.participants += shirt.participants
      total.guests += shirt.guests
      bySize.set(shirt.shirt_size, total)
    }
    return sizes.map(size => ({ size, ...bySize.get(size) ?? { participants: 0, guests: 0 } }))
  }
  const shirts = shirtsFor(shirt => scope === 'all' || (shirt.batch_id === null ? 'none' : String(shirt.batch_id)) === scope)
  const metrics = [
    ['মোট রেজিস্ট্রেশন', count.format(totals.registrations)], ['ইউনিক মোবাইল নম্বর', count.format(totals.unique_mobiles)],
    ['অতিরিক্ত অতিথি', count.format(totals.guests)], ['পেমেন্ট তথ্য জমা', count.format(totals.submitted)],
    ['যাচাই বাকি', count.format(totals.unverified)], ['পেমেন্ট অনুমোদিত', count.format(totals.verified)],
    ['পেমেন্ট প্রত্যাখ্যাত', count.format(totals.rejected)],
    ...(finance ? [['অনুমোদিত পেমেন্টের পরিমাণ', currency.format(totals.verified_minor! / 100)],
      ['যাচাইয়ের অপেক্ষায়', currency.format(totals.pending_minor! / 100)]] : []),
  ]

  async function exportReport(format: 'csv' | 'xlsx') {
    if (working || !batches.length) return
    setWorking(true)
    setExportMessage('')
    try {
      const headings = ['ব্যাচ', 'রেজিস্ট্রেশন', 'ইউনিক মোবাইল নম্বর', 'অতিথি', 'অনুমোদিত পেমেন্ট',
        ...(finance ? ['অনুমোদিত পেমেন্টের পরিমাণ (টাকা)', 'যাচাইয়ের অপেক্ষায় (টাকা)'] : []),
        ...sizes.map(size => `টি-শার্ট ${size}`)]
      const rows = batches.map(batch => [
        batchName(batch), batch.registrations, batch.unique_mobiles, batch.guests, batch.verified,
        ...(finance ? [(batch.verified_minor ?? 0) / 100, (batch.pending_minor ?? 0) / 100] : []),
        ...shirtsFor(shirt => shirt.batch_id === batch.id).map(shirt => shirt.participants + shirt.guests),
      ])
      await exportRegistrationRows(format, rows, headings, 'cfhs-batch-report')
      setExportMessage('রিপোর্ট ডাউনলোড শুরু হয়েছে।')
    } catch {
      setExportMessage('রিপোর্ট তৈরি করা যায়নি। আবার চেষ্টা করুন।')
    } finally { setWorking(false) }
  }

  return <div className="admin-report">
    <section className="notice admin-panel">
      <h2 id="admin-section-title">ড্যাশবোর্ড ও রিপোর্ট</h2>
      <dl className="admin-report-stats">
        {metrics.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      <p>একই নম্বরে একাধিক রেজিস্ট্রেশন আলাদাভাবে গণনা হয়। ইউনিক মোবাইল কাউন্টে প্রতিটি নম্বর একবার গণনা হয়।</p>
      {finance && <p>যাচাইয়ের অপেক্ষায় থাকা অঙ্কে জমা দেওয়া ও এখনো যাচাই না হওয়া পেমেন্ট অন্তর্ভুক্ত।</p>}
      <button className="form-link" type="button" onClick={() => setAttempt(value => value + 1)}>রিপোর্ট রিফ্রেশ করুন</button>
    </section>
    <section className="notice admin-panel">
      <h3>ব্যাচভিত্তিক অংশগ্রহণ ও সংগ্রহ</h3>
      <label className="form-field">ব্যাচ<select value={scope} onChange={event => setScope(event.target.value)}>
        <option value="all">সব ব্যাচ</option>
        {report.batches.map(batch => <option key={batchKey(batch)} value={batchKey(batch)}>{batchName(batch)}</option>)}
      </select></label>
      <div className="admin-table-scroll"><table className="admin-table">
        <thead><tr>{['ব্যাচ', 'রেজিস্ট্রেশন', 'স্বতন্ত্র নম্বর', 'অতিথি', 'অনুমোদিত পেমেন্ট',
          ...(finance ? ['অনুমোদিত পেমেন্টের পরিমাণ', 'যাচাইয়ের অপেক্ষায়'] : [])].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{batches.length ? batches.map(batch => <tr key={batchKey(batch)}>
          <th scope="row">{batch.id !== null && canOpenBatch
            ? <button className="form-link" type="button" onClick={() => openBatch(batch.id!)}>{batchName(batch)}</button>
            : batchName(batch)}{batch.active === false && ' (বন্ধ)'}</th>
          <td>{count.format(batch.registrations)} <meter min={0} max={max} value={batch.registrations} aria-label="ব্যাচে রেজিস্ট্রেশন" /></td>
          <td>{count.format(batch.unique_mobiles)}</td><td>{count.format(batch.guests)}</td><td>{count.format(batch.verified)}</td>
          {finance && <><td>{currency.format((batch.verified_minor ?? 0) / 100)}</td><td>{currency.format((batch.pending_minor ?? 0) / 100)}</td></>}
        </tr>) : <tr><td colSpan={finance ? 7 : 5}>ব্যাচের তথ্য পাওয়া যায়নি।</td></tr>}</tbody>
      </table></div>
      <div className="form-inline-actions">
        <button className="form-link" type="button" disabled={working || !batches.length} onClick={() => void exportReport('csv')}>সিএসভি এক্সপোর্ট</button>
        <button className="form-link" type="button" disabled={working || !batches.length} onClick={() => void exportReport('xlsx')}>এক্সেল এক্সপোর্ট</button>
        {exportMessage && <span role="status">{exportMessage}</span>}
      </div>
    </section>
    <section className="notice admin-panel">
      <h3>টি-শার্টের পরিসংখ্যান</h3>
      <div className="admin-table-scroll"><table className="admin-table">
        <thead><tr>{['সাইজ', 'পার্টিসিপ্যান্ট', 'অতিথি', 'মোট'].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{shirts.map(shirt => <tr key={shirt.size}><th scope="row">{shirt.size}</th>
          <td>{count.format(shirt.participants)}</td><td>{count.format(shirt.guests)}</td><td>{count.format(shirt.participants + shirt.guests)}</td>
        </tr>)}</tbody>
      </table></div>
    </section>
  </div>
}
