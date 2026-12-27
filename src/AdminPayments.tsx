import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'

export type AdminSession = { role: string; token: string; expiresAt: number }
const labels: Record<string, string> = {
  submitted: 'তথ্য জমা হয়েছে', unverified: 'যাচাই বাকি', verified: 'অনুমোদিত', rejected: 'প্রত্যাখ্যাত',
}
const methods: Record<string, string> = { bkash: 'বিকাশ', nagad: 'নগদ', rocket: 'রকেট', bank: 'ব্যাংক ট্রান্সফার' }
const money = new Intl.NumberFormat('bn-BD', { style: 'currency', currency: 'BDT', minimumFractionDigits: 0 })
const date = new Intl.DateTimeFormat('bn-BD', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Dhaka' })
type Payment = {
  registration_id: number; method_code: string; transaction_id: string | null; sender_reference: string
  status: string; hasScreenshot: boolean; submitted_at: string
  registrations: { registration_code: string; full_name: string; total_minor: number }
}
type History = { previous_status: string; new_status: string; note: string; created_at: string }
type Turnstile = { render: (element: HTMLElement, options: Record<string, unknown>) => string; remove: (id: string) => void }

export function AdminLogin({ onLogin }: { onLogin: (session: AdminSession) => void }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [token, setToken] = useState('')
  const [attempt, setAttempt] = useState(0)
  const target = useRef<HTMLDivElement>(null)
  const sitekey = import.meta.env.VITE_TURNSTILE_SITE_KEY
  useEffect(() => {
    const element = target.current
    if (!sitekey || !element) return
    const browser = window as Window & { turnstile?: Turnstile }
    const script = document.createElement('script')
    let widget: string | undefined
    const render = () => {
      widget = browser.turnstile?.render(element, {
        sitekey, callback: setToken, 'expired-callback': () => setToken(''),
        'error-callback': () => setError('নিরাপত্তা যাচাই করা যায়নি।'),
      })
    }
    if (browser.turnstile) render()
    else {
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
      script.async = true
      script.onload = render
      script.onerror = () => setError('নিরাপত্তা যাচাই লোড করা যায়নি।')
      document.head.append(script)
    }
    return () => { if (widget !== undefined) browser.turnstile?.remove(widget); script.remove() }
  }, [sitekey, attempt])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    if (sitekey && !token) { setError('নিরাপত্তা যাচাই সম্পন্ন করুন।'); return }
    const fields = new FormData(event.currentTarget)
    const password = event.currentTarget.elements.namedItem('password') as HTMLInputElement
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: fields.get('email'), password: fields.get('password'), captchaToken: token || undefined }),
      })
      const data = await response.json() as Partial<AdminSession> & { message?: string }
      if (!response.ok || !data.token || !data.role || !data.expiresAt) {
        setError(data.message ?? 'অ্যাডমিন প্রবেশ করা যায়নি।')
      } else onLogin({ role: data.role, token: data.token, expiresAt: data.expiresAt })
    } catch { setError('অ্যাডমিন সেবা এখন পাওয়া যাচ্ছে না।') }
    finally { password.value = ''; setBusy(false); setToken(''); setAttempt(value => value + 1) }
  }

  return <form className="admin-fields" onSubmit={submit}>
    <label className="form-field">ইমেইল<input name="email" required type="email" placeholder="Email address" maxLength={254} autoComplete="username" /></label>
    <label className="form-field">পাসওয়ার্ড<input name="password" required type="password" placeholder="Password" maxLength={256} autoComplete="current-password" /></label>
    {sitekey && <div ref={target} />}
    {error && <p role="alert" className="form-error">{error}</p>}
    <button className="button" disabled={busy} type="submit">{busy ? 'লগইন হচ্ছে…' : 'লগইন করুন'}</button>
  </form>
}

export function AdminPayments({ session, registrationId }: { session: AdminSession; registrationId?: string }) {
  const [rows, setRows] = useState<Payment[]>([])
  const [selected, setSelected] = useState<Payment>()
  const [status, setStatus] = useState('')
  const [method, setMethod] = useState('')
  const [offset, setOffset] = useState(0)
  const [refresh, setRefresh] = useState(0)
  const [note, setNote] = useState('')
  const [history, setHistory] = useState<History[]>([])
  const [image, setImage] = useState<Blob>()
  const [imageUrl, setImageUrl] = useState('')
  const [error, setError] = useState('')
  const [detailError, setDetailError] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const headers = { Authorization: `Bearer ${session.token}` }

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setRows([])
    setError('')
    const params = new URLSearchParams({ status, method, offset: String(offset) })
    if (registrationId) params.set('id', registrationId)
    fetch(`/api/admin/payments?${params}`, { headers: { Authorization: `Bearer ${session.token}` }, signal: controller.signal })
      .then(async response => {
        const result = await response.json() as { payments?: Payment[]; message?: string }
        if (!response.ok) throw new Error(result.message ?? 'পেমেন্টের তালিকা পাওয়া যায়নি।')
        if (!controller.signal.aborted) {
          setRows(result.payments ?? [])
          if (registrationId) setSelected(result.payments?.[0])
        }
      })
      .catch((reason: unknown) => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'তালিকা পাওয়া যায়নি।') })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [session.token, status, method, offset, refresh, registrationId])

  useEffect(() => {
    setImageUrl('')
    if (!image) return
    const url = URL.createObjectURL(image)
    setImageUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [image])

  useEffect(() => {
    if (!selected) return
    const controller = new AbortController()
    const options = { headers: { Authorization: `Bearer ${session.token}` }, signal: controller.signal }
    const id = selected.registration_id
    setHistory([])
    setImage(undefined)
    setDetailError('')
    fetch(`/api/admin/history?id=${id}`, options).then(async response => {
      if (!response.ok) throw new Error()
      const data = await response.json() as { history: History[] }
      if (!controller.signal.aborted) setHistory(data.history)
    }).catch(() => { if (!controller.signal.aborted) setDetailError('রিভিউ হিস্ট্রি লোড করা যায়নি।') })
    if (selected.hasScreenshot) void fetch(`/api/admin/evidence?id=${id}`, options).then(async response => {
      if (!response.ok) throw new Error()
      const screenshot = await response.blob()
      if (!controller.signal.aborted) setImage(screenshot)
    }).catch(() => { if (!controller.signal.aborted) setDetailError('পেমেন্টের ছবি লোড করা যায়নি।') })
    return () => controller.abort()
  }, [selected, session.token])

  async function review(next: string) {
    if (!selected || saving) return
    const payment = selected
    if (next === 'rejected' && !note.trim()) { setMessage('প্রত্যাখ্যানের কারণ লিখুন।'); return }
    if (!window.confirm(`এই পেমেন্ট স্ট্যাটাস “${labels[next]}” করবেন?`)) return
    setSaving(true)
    setMessage('')
    try {
      const response = await fetch('/api/admin/review', {
        method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: payment.registration_id, expected: payment.status, status: next, note }),
      })
      const result = await response.json() as { status?: string; message?: string }
      if (!response.ok || !result.status) { setMessage(result.message ?? 'সিদ্ধান্ত সংরক্ষণ করা যায়নি।'); return }
      setSelected({ ...payment, status: result.status })
      setNote('')
      setMessage('পেমেন্ট রিভিউয়ের সিদ্ধান্ত সংরক্ষিত হয়েছে।')
      setRefresh(value => value + 1)
    } catch { setMessage('সিদ্ধান্ত সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।') }
    finally { setSaving(false) }
  }

  return <div className="notice admin-panel">
    <h2 id="admin-section-title">পেমেন্ট রিভিউ</h2>
    {registrationId && <a className="form-link" href="#registrations">রেজিস্ট্রেশন তালিকায় ফিরুন</a>}
    {!registrationId && <div className="admin-filters">
      <label className="form-field">পেমেন্ট স্ট্যাটাস<select disabled={saving} value={status} onChange={event => { setStatus(event.target.value); setOffset(0); setSelected(undefined) }}>
        <option value="">সব অবস্থা</option>{Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      <label className="form-field">পেমেন্ট মাধ্যম<select disabled={saving} value={method} onChange={event => { setMethod(event.target.value); setOffset(0); setSelected(undefined) }}>
        <option value="">সব মাধ্যম</option>{Object.entries(methods).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
    </div>}
    {loading ? <p role="status">পেমেন্ট লোড হচ্ছে…</p> : error ? <p role="alert" className="form-error">{error}</p> :
      <div className="admin-table-scroll"><table className="admin-table">
        <thead><tr><th scope="col">রেজিস্ট্রেশন আইডি</th><th scope="col">মাধ্যম</th><th scope="col">পরিমাণ</th><th scope="col">অবস্থা</th></tr></thead>
        <tbody>{rows.length ? rows.map(row => <tr key={row.registration_id}>
          <td><button className="form-link" type="button" disabled={saving} onClick={() => { setSelected(row); setNote(''); setMessage('') }}>{row.registrations.registration_code}</button></td>
          <td>{methods[row.method_code]}</td><td>{money.format(row.registrations.total_minor / 100)}</td><td>{labels[row.status]}</td>
        </tr>) : <tr><td colSpan={4}>এই তালিকায় কোনো পেমেন্ট নেই।</td></tr>}</tbody>
      </table></div>}
    <div className="flex flex-wrap gap-4">
      {offset > 0 && <button type="button" className="form-link" disabled={saving || loading} onClick={() => setOffset(value => value - 50)}>আগের পেজ</button>}
      {rows.length === 50 && <button type="button" className="form-link" disabled={saving || loading} onClick={() => setOffset(value => value + 50)}>পরের পেজ</button>}
      <button type="button" className="form-link" disabled={saving || loading} onClick={() => { setSelected(undefined); setRefresh(value => value + 1) }}>লিস্ট রিফ্রেশ করুন</button>
    </div>
    {selected && <section className="admin-review">
      <h3>{selected.registrations.registration_code} · {selected.registrations.full_name}</h3>
      <p>জমা: {date.format(new Date(selected.submitted_at))} · {labels[selected.status]}</p>
      <p>লেনদেন আইডি: {selected.transaction_id ?? 'দেওয়া হয়নি'} · প্রেরক: {selected.sender_reference}</p>
      {detailError && <p role="alert" className="form-error">{detailError}</p>}
      {imageUrl && <a href={imageUrl} target="_blank" rel="noreferrer"><img className="admin-evidence" src={imageUrl} alt="পেমেন্টের প্রমাণ বড় করে দেখুন" /></a>}
      <label className="form-field">অভ্যন্তরীণ মন্তব্য<textarea maxLength={2000} placeholder="Internal note" disabled={saving} rows={3} value={note} onChange={event => setNote(event.target.value)} /></label>
      <div className="flex flex-wrap gap-3">{['verified','rejected','unverified'].map(next =>
        <button className="button" type="button" key={next} disabled={saving || selected.status === next}
          onClick={() => void review(next)}>{next === 'verified' ? 'পেমেন্ট অনুমোদন করুন' : next === 'rejected' ? 'প্রত্যাখ্যান করুন' : 'যাচাই বাকি রাখুন'}</button>)}</div>
      {message && <p role="status">{message}</p>}
      <h3>রিভিউ হিস্ট্রি</h3>
      {history.length ? <ul>{history.map((item, index) => <li key={`${item.created_at}-${index}`}>
        {date.format(new Date(item.created_at))} · {labels[item.previous_status]} → {labels[item.new_status]} {item.note && `· ${item.note}`}
      </li>)}</ul> : <p>আগের কোনো সিদ্ধান্ত দেখানো যাচ্ছে না।</p>}
    </section>}
  </div>
}
