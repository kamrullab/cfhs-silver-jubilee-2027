import { useState } from 'react'
import type { FormEvent } from 'react'
import { publicPreview } from './publicPreview'
import { asciiDigits } from './formInput'
import { downloadRegistrationSearchReceipt } from './registrationSearchReceipt'
import './registrationLookup.css'

type Match = { reference: string }
type SavedAccess = { phone: string; id: string; link: string }
const bn = new Intl.NumberFormat('bn-BD')

export function RegistrationLookup() {
  const [phone, setPhone] = useState('')
  const [results, setResults] = useState<Match[]>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [downloadError, setDownloadError] = useState('')
  const [searchedPhone, setSearchedPhone] = useState('')
  const [savedAccess] = useState<SavedAccess | undefined>(() => {
    try {
      const saved: Partial<SavedAccess> | null = JSON.parse(sessionStorage.getItem('cfhs-recent-registration') ?? 'null')
      if (typeof saved?.phone === 'string' && typeof saved.id === 'string'
        && typeof saved.link === 'string' && saved.link.startsWith('/my-registration/details#')) return saved as SavedAccess
    } catch { /* The regular lookup does not need browser storage. */ }
    return undefined
  })

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setError('')
    setDownloadError('')
    setResults(undefined)
    const digits = asciiDigits(phone.trim())
    const normalized = digits.startsWith('01') ? `+88${digits}` : digits
    if (!/^\+8801[3-9]\d{8}$/.test(normalized)) {
      setError('সঠিক বাংলাদেশি মোবাইল নম্বর দিন।')
      return
    }
    setSearchedPhone(normalized)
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

  return <main id="main" className="lookup-page">
    <header className="lookup-hero">
      <div className="shell">
        <img src="/jubilee-logo.png" alt="" width={400} height={400} />
        <h1>আমার রেজিস্ট্রেশন খুঁজুন</h1>
        <p>রেজিস্ট্রেশনের সময় দেওয়া মোবাইল নম্বর ব্যবহার করুন।</p>
      </div>
    </header>
    <div className="shell lookup-layout">
      <section className="lookup-panel" aria-label="মোবাইল নম্বর অনুসন্ধান">
        <form onSubmit={search}>
          <label className="form-field" htmlFor="lookup-phone">মোবাইল নম্বর</label>
          <div className="lookup-controls">
            <div className="form-field">
              <input id="lookup-phone" required type="tel" autoComplete="tel" inputMode="tel" placeholder="01XXXXXXXXX" dir="ltr"
                aria-describedby="lookup-hint" aria-invalid={error ? true : undefined} maxLength={16}
                value={phone} onChange={event => { setPhone(asciiDigits(event.target.value)); setResults(undefined); setError('') }} disabled={busy} />
            </div>
            <button className="lookup-submit" type="submit" disabled={busy}>{busy ? 'খোঁজা হচ্ছে…' : 'রেজিস্ট্রেশন খুঁজুন'}</button>
          </div>
          <p id="lookup-hint" className="lookup-hint">{publicPreview ? 'নমুনা ফল দেখতে 01700000000 লিখুন।' : 'বাংলা বা ইংরেজি অঙ্কে নম্বর লিখতে পারেন।'}</p>
          {error && <p className="lookup-error form-error" role="alert">{error}</p>}
        </form>
        {results && <div className="lookup-outcome" data-empty={results.length === 0}>
          <h2 role="status">{results.length ? `${bn.format(results.length)}টি রেজিস্ট্রেশন পাওয়া গেছে` : 'এই নম্বরে কোনো রেজিস্ট্রেশন পাওয়া যায়নি'}</h2>
          {results.length > 0 ? <ol className="lookup-summary-list">{results.map((match, index) => {
            const suffix = match.reference.slice(-3)
            const privateLink = savedAccess?.phone === searchedPhone && savedAccess.id.endsWith(suffix)
              && results.filter(item => item.reference === match.reference).length === 1 ? savedAccess.link : undefined
            return <li key={index}>
              <details>
                <summary><span>বিস্তারিত দেখুন</span><strong><bdi>{privateLink ? savedAccess?.id : match.reference}</bdi> <span aria-hidden="true">⌄</span></strong></summary>
                <div className="lookup-result-body">
                  <p>মোবাইল নম্বর <strong><bdi dir="ltr">{searchedPhone.replace(/^\+88/, '')}</bdi></strong></p>
                  <button type="button" className="lookup-receipt-button" onClick={() => {
                    setDownloadError('')
                    void downloadRegistrationSearchReceipt(match.reference, searchedPhone.replace(/^\+88/, ''))
                      .catch(() => setDownloadError('সারাংশ ডাউনলোড করা যায়নি। আবার চেষ্টা করুন।'))
                  }}>রেজিস্ট্রেশন সারাংশ ডাউনলোড করুন</button>
                  {privateLink && <a className="form-link" href={privateLink}>পূর্ণ QR কার্ড খুলুন <span aria-hidden="true">→</span></a>}
                </div>
              </details>
            </li>
          })}</ol>
            : <p>রেজিস্ট্রেশনের সময় দেওয়া নম্বরটি মিলিয়ে আবার চেষ্টা করুন।</p>}
        </div>}
        {downloadError && <p className="lookup-error form-error" role="alert">{downloadError}</p>}
      </section>
      <aside className="lookup-help">
        <p>একই নম্বরে একাধিক রেজিস্ট্রেশন থাকলে সেগুলো আলাদা করে দেখাবে।</p>
        <a className="form-link" href="/registration">নতুন রেজিস্ট্রেশন <span aria-hidden="true">→</span></a>
      </aside>
    </div>
  </main>
}
