import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Camera } from './AdminAttendance'
import { attendanceCode, attendanceReference } from './attendanceInput'
import type { AdminSession } from './AdminPayments'
import './gateCheckIn.css'

type Result = {
  created: boolean; name: string; registrationCode: string; checkedInAt: string
  isGuest?: boolean
  emailStatus: 'sent' | 'failed' | 'unconfigured'
}
const date = new Intl.DateTimeFormat('bn-BD', {
  dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Dhaka',
})

export function GateCheckIn({ session, onCheckIn }: { session: AdminSession; onCheckIn?: () => void }) {
  const [camera, setCamera] = useState(false)
  const [input, setInput] = useState('')
  const [result, setResult] = useState<Result>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [emailConfigured, setEmailConfigured] = useState<boolean>()
  const locked = useRef(false)
  useEffect(() => {
    const controller = new AbortController()
    void fetch('/api/admin/attendance-gate', {
      headers: { Authorization: `Bearer ${session.token}` }, signal: controller.signal,
    }).then(async response => {
      if (response.ok) {
        const data = await response.json() as { emailConfigured: boolean }
        if (!controller.signal.aborted) setEmailConfigured(data.emailConfigured)
      }
    }).catch(() => {})
    return () => controller.abort()
  }, [session.token])

  async function checkIn(value: string) {
    if (locked.current) return
    setCamera(false)
    setResult(undefined)
    setError('')
    const code = attendanceCode(value)
    const reference = attendanceReference(value)
    if (!reference && !code) {
      setError('কার্ডের QR স্ক্যান করুন অথবা আইডির শেষের নম্বর লিখুন।')
      return
    }
    locked.current = true
    setBusy(true)
    try {
      const response = await fetch('/api/admin/attendance-gate', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(reference ? { reference } : { code }),
      })
      const data = await response.json() as Result & { message?: string }
      if (!response.ok) {
        setError(data.message ?? 'চেক-ইন করা যায়নি।')
        return
      }
      setResult(data)
      if (data.created) onCheckIn?.()
      setInput('')
    } catch {
      setError('চেক-ইনের ফল পাওয়া যায়নি। একই কোড দিয়ে আবার চেষ্টা করুন।')
    } finally {
      locked.current = false
      setBusy(false)
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void checkIn(input)
  }

  return <section className="notice gate-panel" aria-label="উপস্থিতি নথিভুক্ত করুন">
    <div className="gate-entry">
      <form onSubmit={submit}>
        <label className="form-field">রেজিস্ট্রেশন আইডির শেষের নম্বর
          <input value={input} onChange={event => setInput(event.target.value)} required autoComplete="off"
            maxLength={2048} inputMode="numeric" enterKeyHint="go" dir="ltr" placeholder="e.g. 452" disabled={busy} />
        </label>
        <button className="button" disabled={busy}>{busy ? 'চেক-ইন হচ্ছে…' : 'চেক-ইন করুন'}</button>
        <small>যেমন আইডির শেষে ০০০৪৫২ থাকলে ৪৫২ লিখুন।</small>
      </form>
      <button type="button" className="gate-camera-button" disabled={busy} onClick={() => {
        setError(''); setResult(undefined); setCamera(value => !value)
      }}>{camera ? 'ক্যামেরা বন্ধ করুন' : 'QR স্ক্যান করতে ক্যামেরা চালু করুন'}</button>
    </div>
    {camera && <Camera onScan={value => void checkIn(value)} onError={() => {
      setCamera(false)
      setError('ক্যামেরা চালু করা যায়নি। অনুমতি দিন অথবা কোড লিখুন।')
    }} />}
    {emailConfigured === false && <p className="gate-email-note" role="status">চেক-ইন করা যাবে। ইমেইল পাঠানোর সেটিংস এখনো যোগ করা হয়নি।</p>}
    {error && <p className="form-error" role="alert">{error}</p>}
    {result && <div className="gate-result" role="status">
      <h2>{result.created ? `স্বাগতম, ${result.name}!` : 'আগেই চেক-ইন হয়েছে'}</h2>
      {result.isGuest && <p>অতিথির প্রবেশপত্র</p>}
      <p><bdi>{result.registrationCode}</bdi> · {date.format(new Date(result.checkedInAt))}</p>
      <p>{result.emailStatus === 'sent' ? 'নিবন্ধিত ইমেইলে নিশ্চিতকরণ পাঠানো হয়েছে।'
        : result.emailStatus === 'unconfigured' ? 'ইমেইল সেবা এখনো সেট করা হয়নি।'
          : 'ইমেইল পাঠানো যায়নি। একই কোড দিয়ে আবার চেষ্টা করা যাবে।'}</p>
    </div>}
  </section>
}
