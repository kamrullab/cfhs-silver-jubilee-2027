import { useState } from 'react'
import type { FormEvent } from 'react'
import { PublicPageFrame } from './PublicPageFrame'
import { publicPreview } from './publicPreview'

type Match = { reference: string }
const bn = new Intl.NumberFormat('bn-BD')

export function RegistrationLookup() {
  const [phone, setPhone] = useState('')
  const [results, setResults] = useState<Match[]>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setError('')
    setResults(undefined)
    const digits = phone.trim().replace(/[০-৯]/g, digit => String(digit.charCodeAt(0) - 2534))
    const normalized = digits.startsWith('01') ? `+88${digits}` : digits
    if (!/^\+8801[3-9]\d{8}$/.test(normalized)) {
      setError('সঠিক বাংলাদেশি মোবাইল নম্বর দিন।')
      return
    }
    if (publicPreview) {
      setResults(normalized === '+8801700000000'
        ? [{ reference: 'CFHS-SJ27-•••125' }, { reference: 'CFHS-SJ27-•••124' }] : [])
      return
    }
    setBusy(true)
    try {
      const response = await fetch('/api/registration/lookup', {
        method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: normalized,
      })
      const data = await response.json() as { registrations?: Match[]; message?: string }
      if (!response.ok || !Array.isArray(data.registrations)) setError(data.message ?? 'এখন অনুসন্ধান করা যাচ্ছে না।')
      else setResults(data.registrations)
    } catch {
      setError('এখন অনুসন্ধান করা যাচ্ছে না। পরে আবার চেষ্টা করুন।')
    } finally { setBusy(false) }
  }

  return <PublicPageFrame title="আমার নিবন্ধন খুঁজুন" intro="নিবন্ধনের সময় দেওয়া মোবাইল নম্বর দিয়ে নিবন্ধন খুঁজুন।">
    <div className="lookup-layout">
      <section className="notice lookup-panel" aria-label="মোবাইল নম্বর অনুসন্ধান">
        <form onSubmit={search}>
          <label className="form-field" htmlFor="lookup-phone">মোবাইল নম্বর</label>
          <div className="lookup-controls">
            <div className="form-field">
              <input id="lookup-phone" required type="tel" autoComplete="tel" inputMode="tel" placeholder="০১XXXXXXXXX"
                aria-describedby="lookup-hint" aria-invalid={error ? true : undefined} maxLength={16}
                value={phone} onChange={event => { setPhone(event.target.value); setResults(undefined); setError('') }} disabled={busy} />
            </div>
            <button className="button" type="submit" disabled={busy}>{busy ? 'খোঁজা হচ্ছে…' : 'নিবন্ধন খুঁজুন'}</button>
          </div>
          <p id="lookup-hint" className="lookup-hint">{publicPreview ? 'নমুনা ফল দেখতে ০১৭০০০০০০০০ লিখুন।' : 'বাংলা বা ইংরেজি অঙ্কে নম্বর লিখতে পারবেন।'}</p>
          {error && <p className="lookup-error form-error" role="alert">{error}</p>}
        </form>
        {results && <div className="lookup-outcome" role="status">
          <h2>{results.length ? `${bn.format(results.length)}টি নিবন্ধন পাওয়া গেছে` : 'এই নম্বরে কোনো নিবন্ধন পাওয়া যায়নি'}</h2>
          {results.length > 0 ? <ol className="lookup-summary-list">{results.map((match, index) =>
            <li key={index}><span>নিবন্ধন {bn.format(index + 1)}</span><strong><bdi>{match.reference}</bdi></strong></li>)}</ol>
            : <p>নিবন্ধনের সময় দেওয়া নম্বরটি মিলিয়ে আবার চেষ্টা করুন।</p>}
        </div>}
      </section>
      <aside className="lookup-help">
        <h2>নিবন্ধন কার্ড দেখতে চান?</h2>
        <p>JPEG কার্ডের লিংক নিবন্ধনের নিশ্চিতকরণ ইমেইলে পাবেন। কার্ডটি থাকলে QR লিংক দিয়ে যাচাই করতে পারবেন।</p>
        <a href="/verify">কার্ড যাচাই করুন <span aria-hidden="true">→</span></a>
      </aside>
    </div>
  </PublicPageFrame>
}
