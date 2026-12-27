import { attendanceReference } from './attendanceInput'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { AdminSession } from './AdminPayments'

type Guest = { id: number; name: string; relationship: string; checkedInAt: string | null }
type Entry = {
  registrationCode: string; name: string; batch: number | null; paymentStatus: string | null
  checkedInAt: string | null; guests: Guest[]
}
type Summary = {
  participants: number; guests: number
  recent: { id: number; registrationCode: string; name: string; checkedInAt: string; isGuest: boolean }[]
}
const payments: Record<string, string> = { submitted: 'তথ্য জমা হয়েছে', unverified: 'যাচাই বাকি', verified: 'অনুমোদিত', rejected: 'প্রত্যাখ্যাত' }
const number = new Intl.NumberFormat('bn-BD')
const date = new Intl.DateTimeFormat('bn-BD', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Dhaka',
})

export function Camera({ onScan, onError }: { onScan: (value: string) => void; onError: () => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [ready, setReady] = useState(false)
  const callbacks = useRef({ onScan, onError })
  callbacks.current = { onScan, onError }
  useEffect(() => {
    const element = video.current
    if (!element) return
    let stopped = false
    let handled = false
    let controls: { stop: () => void } | undefined
    void import('@zxing/browser').then(async ({ BrowserQRCodeReader }) => {
      if (stopped) return
      const reader = new BrowserQRCodeReader()
      controls = await reader.decodeFromConstraints({ video: { facingMode: { ideal: 'environment' } }, audio: false }, element,
        (result, _error, scan) => {
          if (!result || stopped || handled) return
          handled = true
          scan.stop()
          callbacks.current.onScan(result.getText())
        })
      if (stopped || handled) controls.stop()
    }).catch(() => { if (!stopped) callbacks.current.onError() })
    return () => {
      stopped = true
      controls?.stop()
      const stream = element.srcObject
      if (stream instanceof MediaStream) stream.getTracks().forEach(track => track.stop())
    }
  }, [])
  return <figure className="attendance-scanner">
    <div className="attendance-scanner-preview">
      <video className="attendance-camera" ref={video} onPlaying={() => setReady(true)}
        aria-label="রেজিস্ট্রেশন কিউআর স্ক্যানের ক্যামেরা" muted playsInline />
      <div className="attendance-scan-frame" aria-hidden="true">
        <span /><span /><span /><span />
      </div>
    </div>
    <figcaption role="status">{ready ? 'কার্ডের QR কোডটি ফ্রেমের ভেতরে ধরুন।' : 'ক্যামেরা চালু হচ্ছে…'}</figcaption>
  </figure>
}

export function AdminAttendance({ session, gateVersion }: { session: AdminSession; gateVersion?: number }) {
  const [summary, setSummary] = useState<Summary>()
  const [summaryError, setSummaryError] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const [camera, setCamera] = useState(false)
  const [input, setInput] = useState('')
  const [reference, setReference] = useState('')
  const [entry, setEntry] = useState<Entry>()
  const [status, setStatus] = useState<{ text: string; error: boolean }>()
  const [busy, setBusy] = useState(false)
  const locked = useRef(false)
  const auth = `Bearer ${session.token}`

  useEffect(() => {
    const controller = new AbortController()
    let pending = false
    async function update() {
      if (pending || controller.signal.aborted || document.hidden) return
      pending = true
      try {
        const response = await fetch('/api/admin/attendance-summary', {
          headers: { Authorization: auth }, signal: controller.signal,
        })
        if (!response.ok) throw new Error()
        const data = await response.json() as Summary
        if (controller.signal.aborted) return
        setSummary(data)
        setSummaryError(false)
      } catch { if (!controller.signal.aborted) setSummaryError(true) }
      finally { pending = false }
    }
    void update()
    const timer = window.setInterval(() => void update(), 15_000)
    document.addEventListener('visibilitychange', update)
    return () => { controller.abort(); window.clearInterval(timer); document.removeEventListener('visibilitychange', update) }
  }, [auth, refresh, gateVersion])

  async function lookup(value: string) {
    if (locked.current) return
    setCamera(false)
    setEntry(undefined)
    setReference('')
    const ref = attendanceReference(value)
    if (!ref) { setStatus({ text: 'কার্ডের কিউআর লিংক বা যাচাই রেফারেন্স সঠিক নয়।', error: true }); return }
    locked.current = true
    setBusy(true)
    setStatus(undefined)
    try {
      const response = await fetch('/api/admin/attendance-lookup', {
        method: 'POST', headers: { Authorization: auth, 'Content-Type': 'application/json' },
        body: JSON.stringify({ reference: ref }),
      })
      const result = await response.json() as Entry & { message?: string }
      if (!response.ok) { setStatus({ text: result.message ?? 'রেজিস্ট্রেশন খুঁজে পাওয়া যায়নি।', error: true }); return }
      setReference(ref)
      setEntry(result)
      setInput(value)
    } catch { setStatus({ text: 'রেজিস্ট্রেশন খোঁজা যায়নি। আবার চেষ্টা করুন।', error: true }) }
    finally { locked.current = false; setBusy(false) }
  }

  async function checkIn(guestId: number | null) {
    if (locked.current || !reference || !entry) return
    locked.current = true
    setBusy(true)
    setStatus(undefined)
    try {
      const response = await fetch('/api/admin/attendance-check-in', {
        method: 'POST', headers: { Authorization: auth, 'Content-Type': 'application/json' },
        body: JSON.stringify({ reference, guestId }),
      })
      const result = await response.json() as { created?: boolean; checkedInAt?: string; message?: string }
      const checkedInAt = result.checkedInAt
      if (!response.ok || !checkedInAt) {
        setStatus({ text: result.message ?? 'চেক-ইন সংরক্ষণ করা যায়নি।', error: true }); return
      }
      setEntry(previous => previous && (guestId === null ? { ...previous, checkedInAt } :
        { ...previous, guests: previous.guests.map(guest => guest.id === guestId ? { ...guest, checkedInAt } : guest) }))
      setStatus({ text: result.created ? 'চেক-ইন সংরক্ষিত হয়েছে।' : 'আগেই চেক-ইন হয়েছে। নতুন রেকর্ড তৈরি হয়নি।', error: false })
      setRefresh(value => value + 1)
    } catch { setStatus({ text: 'সার্ভারের উত্তর পাওয়া যায়নি। আবার চেক-ইন করলে আগের রেকর্ড যাচাই করা হবে।', error: true }) }
    finally { locked.current = false; setBusy(false) }
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    void lookup(input)
  }

  return <div className="admin-report">
    <section className="notice admin-panel">
      <h2 id="admin-section-title">কিউআর চেক-ইন ও অ্যাটেনড্যান্স</h2>
      {summary && <dl className="admin-report-stats">
        <div><dt>উপস্থিত পার্টিসিপ্যান্ট</dt><dd>{number.format(summary.participants)}</dd></div>
        <div><dt>উপস্থিত অতিথি</dt><dd>{number.format(summary.guests)}</dd></div>
        <div><dt>মোট অ্যাটেনড্যান্স</dt><dd>{number.format(summary.participants + summary.guests)}</dd></div>
      </dl>}
      {summaryError ? <p className="form-error" role="status">সর্বশেষ কাউন্টার পাওয়া যায়নি। আবার লোড করুন।</p>
        : !summary && <p role="status">অ্যাটেনড্যান্স কাউন্টার লোড হচ্ছে…</p>}
      <button type="button" className="form-link" onClick={() => setRefresh(value => value + 1)}>কাউন্টার রিফ্রেশ করুন</button>
    </section>
    <section className="notice admin-panel">
      <h3>রেজিস্ট্রেশন কার্ড যাচাই</h3>
      <p>কার্ড স্ক্যান করে রেজিস্ট্রেশন খুলুন। তারপর উপস্থিত ব্যক্তি ও অতিথিদের আলাদা করে চেক-ইন করুন।</p>
      <a className="form-link" href="/qr-enty">দ্রুত চেক-ইন পেজ খুলুন →</a>
      <div><button type="button" className="form-link" disabled={busy}
        onClick={() => { setStatus(undefined); setCamera(value => !value) }}>{camera ? 'ক্যামেরা বন্ধ করুন' : 'ক্যামেরা দিয়ে কিউআর স্ক্যান করুন'}</button></div>
      {camera && <Camera onScan={value => void lookup(value)} onError={() => {
        setCamera(false)
        setStatus({ text: 'ক্যামেরা চালু করা যায়নি। অনুমতি যাচাই করুন অথবা কিউআর লিংক ব্যবহার করুন।', error: true })
      }} />}
      <form className="admin-panel" onSubmit={submit}>
        <label className="form-field">কিউআর লিংক বা রেফারেন্স<input placeholder="QR link or reference" value={input} onChange={event => setInput(event.target.value)}
          maxLength={2048} autoComplete="off" required disabled={busy} /></label>
        <div><button className="button" type="submit" disabled={busy}>{busy ? 'অপেক্ষা করুন…' : 'রেজিস্ট্রেশন দেখুন'}</button></div>
      </form>
      {status && <p role={status.error ? 'alert' : 'status'} className={status.error ? 'form-error' : undefined}>{status.text}</p>}
    </section>
    {entry && <section className="notice admin-panel">
      <h3>{entry.registrationCode} · {entry.name}</h3>
      <p>পেমেন্ট: {entry.paymentStatus ? payments[entry.paymentStatus] : 'তথ্য নেই'}
        {entry.batch !== null && ` · ব্যাচ ${entry.batch.toLocaleString('bn-BD', { useGrouping: false })}`}</p>
      <div className="admin-table-scroll"><table className="admin-table">
        <thead><tr><th scope="col">উপস্থিত ব্যক্তি</th><th scope="col">ধরন</th><th scope="col">চেক-ইন</th></tr></thead>
        <tbody>
          <tr><th scope="row">{entry.name}</th><td>পার্টিসিপ্যান্ট</td><td>{entry.checkedInAt ? date.format(new Date(entry.checkedInAt)) :
            <button className="form-link" type="button" disabled={busy} onClick={() => void checkIn(null)}>পার্টিসিপ্যান্ট চেক-ইন</button>}</td></tr>
          {entry.guests.map(guest => <tr key={guest.id}><th scope="row">{guest.name}</th><td>অতিথি{guest.relationship && ` · ${guest.relationship}`}</td>
            <td>{guest.checkedInAt ? date.format(new Date(guest.checkedInAt)) :
              <button className="form-link" type="button" disabled={busy} aria-label={`${guest.name} চেক-ইন`} onClick={() => void checkIn(guest.id)}>অতিথি চেক-ইন</button>}</td>
          </tr>)}
        </tbody>
      </table></div>
    </section>}
    {summary && <section className="notice admin-panel">
      <h3>সাম্প্রতিক চেক-ইন</h3>
      {summary.recent.length ? <div className="admin-table-scroll"><table className="admin-table">
        <thead><tr>{['নাম','রেজিস্ট্রেশন আইডি','ধরন','সময়'].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{summary.recent.map(item => <tr key={item.id}><th scope="row">{item.name}</th>
          <td>{item.registrationCode}</td><td>{item.isGuest ? 'অতিথি' : 'পার্টিসিপ্যান্ট'}</td>
          <td>{date.format(new Date(item.checkedInAt))}</td></tr>)}</tbody>
      </table></div> : <p>এখনো কোনো চেক-ইন হয়নি।</p>}
    </section>}
  </div>
}
