import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { AdminSession } from './AdminPayments'
import { exportRegistrationRows } from './registrationExport'
import { AdminCardActions } from './AdminCardActions'

type Row = {
  id: number; registration_code: string; full_name: string; mobile_e164: string; passing_year: number | null
  created_at: string; total_minor: number; payment_status: string; guest_count: number
}
type Batch = { id: number; passing_year: number }
type Payment = { status: string; payment_methods: { label_bn: string } | null }
type Detail = Omit<Row, 'payment_status' | 'guest_count' | 'passing_year'> & {
  admin_edit_version: number
  registration_cards: { generated_at: string } | null
  confirmation_emails: { status: string } | null
  email: string; mailing_address: string; category: string; class_name: string | null; occupation: string | null
  shirt_size: string | null; public_listing_consent: boolean; registration_fee_minor: number
  guest_fee_minor: number; shirt_fee_minor: number; contributions_minor: number
  batches: { passing_year: number } | null; payments: Payment | Payment[] | null
  registration_guests: { full_name: string; relationship: string; age: number | null; shirt_size: string | null }[]
  registration_contributions: { amount_minor: number; contribution_options: { label_bn: string } | null }[]
}
const states: Record<string, string> = {
  submitted: 'তথ্য জমা হয়েছে', unverified: 'যাচাই বাকি', verified: 'অনুমোদিত', rejected: 'প্রত্যাখ্যাত',
}
const categories: Record<string, string> = {
  alumni: 'প্রাক্তন শিক্ষার্থী', student: 'বর্তমান শিক্ষার্থী', teacher: 'শিক্ষক',
  former_teacher: 'প্রাক্তন শিক্ষক', guest: 'অতিথি', other: 'অন্যান্য',
}
const bn = new Intl.NumberFormat('bn-BD', { useGrouping: false })
const money = new Intl.NumberFormat('bn-BD', { style: 'currency', currency: 'BDT', minimumFractionDigits: 0 })
const date = new Intl.DateTimeFormat('bn-BD', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Dhaka' })
const formatAmount = (value: number) => money.format(value / 100)
const emptyFilters = { q: '', batch: '', status: '', from: '', through: '' }

function RegistrationDetails({ entry }: { entry: Detail }) {
  const payment = Array.isArray(entry.payments) ? entry.payments[0] : entry.payments
  const fields = [
    ['নাম', entry.full_name], ['মোবাইল', entry.mobile_e164], ['ইমেইল', entry.email], ['ঠিকানা', entry.mailing_address],
    ['রেজিস্ট্রেশনের ধরন', categories[entry.category]], ['ব্যাচ', entry.batches ? bn.format(entry.batches.passing_year) : undefined],
    ['শ্রেণি', entry.class_name], ['পেশা', entry.occupation], ['টি-শার্ট', entry.shirt_size],
    ['প্রকাশ্য তালিকায় সম্মতি', entry.public_listing_consent ? 'দিয়েছেন' : 'দেননি'],
    ['রেজিস্ট্রেশনের তারিখ', date.format(new Date(entry.created_at))],
    ['পেমেন্ট মাধ্যম', payment?.payment_methods?.label_bn], ['পেমেন্ট স্ট্যাটাস', payment ? states[payment.status] : undefined],
  ]
  const fees = [
    ['রেজিস্ট্রেশন', entry.registration_fee_minor], ['অতিথি', entry.guest_fee_minor], ['টি-শার্ট', entry.shirt_fee_minor],
    ['অবদান', entry.contributions_minor], ['সর্বমোট', entry.total_minor],
  ] as const
  return <>
    <h3>{entry.registration_code}</h3>
    <dl className="admin-detail-grid">
      {fields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd><bdi>{value || 'তথ্য নেই'}</bdi></dd></div>)}
    </dl>
    <h3>অতিথি ({bn.format(entry.registration_guests.length)})</h3>
    {entry.registration_guests.length ? <ul>
      {entry.registration_guests.map((guest, index) => <li key={index}>
        {guest.full_name}{guest.relationship && ` · ${guest.relationship}`}
        {guest.age !== null && ` · বয়স ${bn.format(guest.age)}`}
        {guest.shirt_size && ` · টি-শার্ট ${guest.shirt_size}`}
      </li>)}
    </ul> : <p>অতিরিক্ত অতিথি নেই।</p>}
    <h3>ফি ও অবদান</h3>
    <dl className="form-total">{fees.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{formatAmount(value)}</dd></div>)}</dl>
    {entry.registration_contributions.length > 0 && <ul>
      {entry.registration_contributions.map((item, index) => <li key={index}>
        {item.contribution_options?.label_bn ?? 'অতিরিক্ত অবদান'} · {formatAmount(item.amount_minor)}
      </li>)}
    </ul>}
  </>
}

function RegistrationEdit({ entry, token, onSave, onCancel }: {
  entry: Detail; token: string; onSave: (entry: Detail) => void; onCancel: () => void
}) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const fields = new FormData(event.currentTarget)
    const text = (key: string) => String(fields.get(key) ?? '').trim()
    const fullName = text('fullName'), address = text('address'), className = text('className'), occupation = text('occupation')
    if (!fullName || !address) { setError('নাম ও ঠিকানা লিখুন।'); return }
    setSaving(true)
    setError('')
    try {
      const response = await fetch('/api/admin/registration-edit', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: entry.id, version: entry.admin_edit_version, fullName, address, className, occupation }),
      })
      const result = await response.json() as { message?: string; version?: number }
      if (!response.ok || typeof result.version !== 'number') {
        setError(result.message ?? 'পরিবর্তন সংরক্ষণ করা যায়নি।')
        return
      }
      onSave({ ...entry, admin_edit_version: result.version, full_name: fullName, mailing_address: address,
        class_name: className || null, occupation: occupation || null })
    } catch { setError('পরিবর্তন সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।') }
    finally { setSaving(false) }
  }
  return <form className="admin-panel" onSubmit={save}>
    <h3>রেজিস্ট্রেশন এডিট</h3>
    <p>নাম, ঠিকানা, শ্রেণি ও পেশা সম্পাদনা করা যাবে।</p>
    <fieldset className="form-grid" disabled={saving}>
      <label className="form-field">সম্পূর্ণ নাম<input name="fullName" required placeholder="Full name" maxLength={160} defaultValue={entry.full_name} /></label>
      <label className="form-field">ঠিকানা<input name="address" required placeholder="Street address" maxLength={500} defaultValue={entry.mailing_address} /></label>
      <label className="form-field">শ্রেণি<input name="className" placeholder="Class" maxLength={80} defaultValue={entry.class_name ?? ''} /></label>
      <label className="form-field">পেশা<input name="occupation" placeholder="Occupation" maxLength={160} defaultValue={entry.occupation ?? ''} /></label>
    </fieldset>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="flex flex-wrap gap-3">
      <button type="submit" className="button" disabled={saving}>{saving ? 'সংরক্ষণ হচ্ছে…' : 'পরিবর্তন সংরক্ষণ করুন'}</button>
      <button type="button" className="form-link" disabled={saving} onClick={onCancel}>বাতিল</button>
    </div>
  </form>
}

export function AdminRegistrations({ session, initialBatch }: { session: AdminSession; initialBatch?: number }) {
  const [draft, setDraft] = useState(() => ({ ...emptyFilters, batch: initialBatch === undefined ? '' : String(initialBatch) }))
  const [filters, setFilters] = useState(draft)
  const [offset, setOffset] = useState(0)
  const [rows, setRows] = useState<Row[]>([])
  const [batches, setBatches] = useState<Batch[]>([])
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [refresh, setRefresh] = useState(0)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<number>()
  const [detail, setDetail] = useState<Detail>()
  const [detailError, setDetailError] = useState('')
  const [editing, setEditing] = useState(false)
  const [detailRefresh, setDetailRefresh] = useState(0)
  const [editMessage, setEditMessage] = useState('')
  const [exporting, setExporting] = useState(false)
  const [exportMessage, setExportMessage] = useState('')
  const detailHeading = useRef<HTMLHeadingElement>(null)
  const selectedButton = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    const params = new URLSearchParams({ ...filters, offset: String(offset) })
    setLoading(true)
    setRows([])
    setHasMore(false)
    setError('')
    fetch(`/api/admin/registrations?${params}`, {
      headers: { Authorization: `Bearer ${session.token}` }, signal: controller.signal,
    }).then(async response => {
      const data = await response.json() as { registrations?: Row[]; batches?: Batch[]; hasMore?: boolean; message?: string }
      if (controller.signal.aborted) return
      if (!response.ok) { setError(data.message ?? 'রেজিস্ট্রেশন লিস্ট পাওয়া যায়নি।'); return }
      setRows(data.registrations ?? [])
      setBatches(data.batches ?? [])
      setHasMore(Boolean(data.hasMore))
    }).catch(() => { if (!controller.signal.aborted) setError('রেজিস্ট্রেশন লিস্ট পাওয়া যায়নি।') })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [session.token, filters, offset, refresh])

  useEffect(() => {
    if (selected === undefined) return
    detailHeading.current?.focus()
    const controller = new AbortController()
    fetch(`/api/admin/registration-detail?id=${selected}`, {
      headers: { Authorization: `Bearer ${session.token}` }, signal: controller.signal,
    }).then(async response => {
      const data = await response.json() as { registration?: Detail; message?: string }
      if (controller.signal.aborted) return
      if (!response.ok || !data.registration) { setDetailError(data.message ?? 'ডিটেইলস পাওয়া যায়নি।'); return }
      setDetail(data.registration)
    }).catch(() => { if (!controller.signal.aborted) setDetailError('ডিটেইলস পাওয়া যায়নি।') })
    return () => controller.abort()
  }, [selected, session.token, detailRefresh])

  async function download(format: 'csv' | 'xlsx') {
    if (exporting || !window.confirm('এই ফাইলে অংশগ্রহণকারীর নাম ও মোবাইল নম্বর থাকবে। ডাউনলোড করবেন?')) return
    setExporting(true)
    setExportMessage('ফাইল তৈরি হচ্ছে…')
    try {
      const records: Row[] = []
      const seen = new Set<number>()
      for (let pageOffset = 0; ; pageOffset += 50) {
        const params = new URLSearchParams({ ...filters, offset: String(pageOffset) })
        const response = await fetch(`/api/admin/registrations?${params}`, { headers: { Authorization: `Bearer ${session.token}` } })
        const result = await response.json() as { registrations?: Row[]; hasMore?: boolean; message?: string }
        if (!response.ok || !result.registrations) throw new Error(result.message ?? 'তালিকা পাওয়া যায়নি।')
        for (const row of result.registrations) {
          if (seen.has(row.id)) throw new Error('তালিকায় নতুন পরিবর্তন হয়েছে। আবার চেষ্টা করুন।')
          seen.add(row.id)
          records.push(row)
        }
        if (!result.hasMore) break
        if (records.length >= 5000) throw new Error('একবারে সর্বোচ্চ ৫,০০০ রেজিস্ট্রেশন ডাউনলোড করা যাবে। তারিখ বা ব্যাচ দিয়ে তালিকা ছোট করুন।')
      }
      if (!records.length) throw new Error('ডাউনলোড করার মতো কোনো রেজিস্ট্রেশন নেই।')
      await exportRegistrationRows(format, records.map(row => [
        row.registration_code, row.full_name, row.mobile_e164, row.passing_year ?? '',
        date.format(new Date(row.created_at)), row.guest_count, row.total_minor / 100, states[row.payment_status] ?? '',
      ]))
      setExportMessage('ফাইল ডাউনলোড শুরু হয়েছে।')
    } catch (reason) {
      setExportMessage(reason instanceof Error ? reason.message : 'ফাইল তৈরি করা যায়নি।')
    } finally { setExporting(false) }
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setOffset(0)
    setSelected(undefined)
    setEditing(false)
    setFilters({ ...draft })
  }

  return <div className="notice admin-panel">
    <h2 id="admin-section-title">রেজিস্ট্রেশন লিস্ট</h2>
    <form className="admin-panel" onSubmit={search}>
      <div className="admin-filters">
        <label className="form-field">রেজিস্ট্রেশন সার্চ<input type="search" value={draft.q} maxLength={160}
          placeholder="Name, mobile number, or registration ID" onChange={event => setDraft({ ...draft, q: event.target.value })} /></label>
        <label className="form-field">ব্যাচ<select value={draft.batch} onChange={event => setDraft({ ...draft, batch: event.target.value })}>
          <option value="">All batches</option>{batches.map(batch => <option key={batch.id} value={batch.id}>{batch.passing_year}</option>)}
        </select></label>
        <label className="form-field">পেমেন্ট স্ট্যাটাস<select value={draft.status} onChange={event => setDraft({ ...draft, status: event.target.value })}>
          <option value="">All statuses</option>{Object.entries(states).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
        <label className="form-field">শুরুর তারিখ<input type="date" value={draft.from} max={draft.through || undefined}
          onChange={event => setDraft({ ...draft, from: event.target.value })} /></label>
        <label className="form-field">শেষ তারিখ<input type="date" value={draft.through} min={draft.from || undefined}
          onChange={event => setDraft({ ...draft, through: event.target.value })} /></label>
      </div>
      <div className="flex flex-wrap gap-3">
        <button className="button" type="submit">সার্চ করুন</button>
        <button className="form-link" type="button" onClick={() => {
          setDraft(emptyFilters); setFilters({ ...emptyFilters }); setOffset(0); setSelected(undefined); setEditing(false)
        }}>ফিল্টার মুছুন</button>
      </div>
    </form>
    <div className="form-inline-actions">
      <button className="form-link" type="button" disabled={exporting || loading || !rows.length} onClick={() => void download('csv')}>সিএসভি এক্সপোর্ট</button>
      <button className="form-link" type="button" disabled={exporting || loading || !rows.length} onClick={() => void download('xlsx')}>এক্সেল এক্সপোর্ট</button>
      {exportMessage && <span role="status">{exportMessage}</span>}
    </div>
    {loading ? <p role="status">রেজিস্ট্রেশন লিস্ট লোড হচ্ছে…</p> : error ? <p role="alert" className="form-error">{error}</p> :
      <div className="admin-table-scroll"><table className="admin-table">
        <caption className="sr-only">রেজিস্ট্রেশন অনুসন্ধানের ফলাফল</caption>
        <thead><tr>{['রেজিস্ট্রেশন আইডি', 'নাম ও মোবাইল', 'ব্যাচ', 'তারিখ', 'অতিথি', 'সর্বমোট', 'পেমেন্ট'].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{rows.length ? rows.map(row => <tr key={row.id}>
          <td><strong>{row.registration_code}</strong>
            <div className="admin-row-actions">
              <button type="button" className="form-link" onClick={event => {
                if (selected === row.id) { detailHeading.current?.focus(); return }
                selectedButton.current = event.currentTarget
                setDetail(undefined); setDetailError(''); setEditing(false); setEditMessage(''); setSelected(row.id)
              }}>বিস্তারিত</button>
              {session.role === 'super_admin' && <a className="form-link" href={'#payments/' + row.id}>
                {row.payment_status === 'verified' ? 'পেমেন্ট দেখুন' : 'অনুমোদন / রিভিউ'}
              </a>}
            </div></td>
          <td>{row.full_name}<br /><bdi>{row.mobile_e164}</bdi></td>
          <td>{row.passing_year ? bn.format(row.passing_year) : 'তথ্য নেই'}</td>
          <td>{date.format(new Date(row.created_at))}</td>
          <td>{bn.format(row.guest_count)}</td><td>{formatAmount(row.total_minor)}</td><td>{states[row.payment_status]}</td>
        </tr>) : <tr><td colSpan={7}>কোনো রেজিস্ট্রেশন পাওয়া যায়নি।</td></tr>}</tbody>
      </table></div>}
    <div className="flex flex-wrap gap-4">
      {offset > 0 && <button type="button" className="form-link" disabled={loading} onClick={() => { setOffset(offset - 50); setSelected(undefined) }}>আগের পেজ</button>}
      {hasMore && <button type="button" className="form-link" disabled={loading} onClick={() => { setOffset(offset + 50); setSelected(undefined) }}>পরের পেজ</button>}
      <button type="button" className="form-link" disabled={loading} onClick={() => { setSelected(undefined); setRefresh(value => value + 1) }}>লিস্ট রিফ্রেশ করুন</button>
    </div>
    {selected !== undefined && <section id="registration-detail" className="admin-review">
      <div className="flex flex-wrap justify-between gap-4">
        <h3 ref={detailHeading} tabIndex={-1}>রেজিস্ট্রেশনের ডিটেইলস</h3>
        <button type="button" className="form-link" onClick={() => { setSelected(undefined); setEditing(false); selectedButton.current?.focus() }}>ডিটেইলস বন্ধ করুন</button>
      </div>
      {detail ? <RegistrationDetails entry={detail} /> : detailError
        ? <p role="alert" className="form-error">{detailError}</p> : <p role="status">ডিটেইলস লোড হচ্ছে…</p>}
      {detail && (editing ? <RegistrationEdit key={detail.id} entry={detail} token={session.token}
        onCancel={() => setEditing(false)} onSave={saved => {
          setDetail(saved); setEditing(false); setEditMessage('পরিবর্তন সংরক্ষণ করা হয়েছে।'); setRefresh(value => value + 1)
        }} /> : <div className="form-inline-actions">
          <button type="button" className="form-link" onClick={() => { setEditMessage(''); setEditing(true) }}>রেজিস্ট্রেশন এডিট করুন</button>
          <button type="button" className="form-link" onClick={() => {
            setDetail(undefined); setDetailError(''); setEditMessage(''); setDetailRefresh(value => value + 1)
          }}>ডিটেইলস রিফ্রেশ করুন</button>
        </div>)}
      {editMessage && <p role="status">{editMessage}</p>}
      {detail && <AdminCardActions key={detail.id} id={detail.id} code={detail.registration_code} token={session.token}
        generatedAt={detail.registration_cards?.generated_at} emailStatus={detail.confirmation_emails?.status}
        onUpdated={() => setDetailRefresh(value => value + 1)} />}
    </section>}
  </div>
}
