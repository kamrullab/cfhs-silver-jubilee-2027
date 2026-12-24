import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { PublicPageFrame } from './PublicPageFrame'
import { publicPreview } from './publicPreview'

type Result = {
  registrationId: string
  name: string
  batch: number | null
  createdAt: string
  guestCount: number
  totalMinor: number
  paymentStatus: string
  downloadUrl: string | null
}

type Widget = {
  render: (element: HTMLElement, options: Record<string, unknown>) => string
  remove: (id: string) => void
}

const paymentLabels: Record<string, string> = {
  submitted: 'তথ্য জমা হয়েছে', unverified: 'যাচাই বাকি',
  verified: 'যাচাই হয়েছে', rejected: 'পেমেন্টে সমস্যা',
}
const number = new Intl.NumberFormat('bn-BD')
const currency = new Intl.NumberFormat('bn-BD', { style: 'currency', currency: 'BDT' })
const date = new Intl.DateTimeFormat('bn-BD', { dateStyle: 'medium', timeZone: 'Asia/Dhaka' })
const asciiDigits = (value: string) => value.replace(/[০-৯]/g, digit => String(digit.charCodeAt(0) - 2534))
const lookupSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY

export function RegistrationLookup() {
  const [step, setStep] = useState<'phone' | 'code' | 'results'>('phone')
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [token, setToken] = useState('')
  const [challenge, setChallenge] = useState(0)
  const [results, setResults] = useState<Result[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const challengeElement = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (publicPreview || step !== 'phone') return
    const target = challengeElement.current
    const siteKey = lookupSiteKey
    if (!target || !siteKey) {
      setError('মোবাইল যাচাই সেবা এখনো চালু হয়নি।')
      return
    }
    const browser = window as Window & { turnstile?: Widget }
    const script = document.createElement('script')
    let widgetId: string | undefined
    const render = () => {
      widgetId = browser.turnstile?.render(target, {
        sitekey: siteKey,
        callback: (value: string) => setToken(value),
        'expired-callback': () => setToken(''),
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
    return () => {
      if (widgetId !== undefined) browser.turnstile?.remove(widgetId)
      script.remove()
    }
  }, [step, challenge])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    if (publicPreview) {
      setError('')
      if (step === 'phone') setStep('code')
      else if (asciiDigits(code.trim()) !== '123456') setError('পরীক্ষামূলক কোড ১২৩৪৫৬ লিখুন।')
      else {
        setResults([
          { registrationId: 'CFHS-SJ27-000125', name: 'নমুনা নিবন্ধনকারী', batch: 2015, createdAt: '2026-12-01T06:00:00Z',
            guestCount: 2, totalMinor: 130000, paymentStatus: 'submitted', downloadUrl: null },
          { registrationId: 'CFHS-SJ27-000124', name: 'আরেকটি নমুনা নিবন্ধন', batch: 2002, createdAt: '2026-11-30T06:00:00Z',
            guestCount: 0, totalMinor: 50000, paymentStatus: 'verified', downloadUrl: null },
        ])
        setStep('results')
      }
      return
    }
    if (step === 'phone' && !token) {
      setError('নিরাপত্তা যাচাই সম্পন্ন করুন।')
      return
    }
    setError('')
    setBusy(true)
    try {
      const response = await fetch('/api/registration/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(step === 'phone'
          ? { action: 'send', phone, captchaToken: token }
          : { action: 'verify', phone, code: asciiDigits(code.trim()) }),
      })
      const data = await response.json() as { sent?: boolean; registrations?: Result[]; message?: string }
      if (!response.ok) {
        setError(data.message ?? 'আবার চেষ্টা করুন।')
      } else if (step === 'phone' && data.sent) {
        setCode('')
        setStep('code')
      } else if (step === 'code' && Array.isArray(data.registrations)) {
        setResults(data.registrations)
        setStep('results')
      } else {
        setError('সার্ভার থেকে সঠিক উত্তর পাওয়া যায়নি।')
      }
    } catch {
      setError('এখন তথ্য পাওয়া যাচ্ছে না। পরে আবার চেষ্টা করুন।')
    } finally {
      if (step === 'phone') {
        setToken('')
        setChallenge(previous => previous + 1)
      }
      setBusy(false)
    }
  }

  function reset(clearPhone: boolean) {
    setStep('phone')
    setError('')
    setToken('')
    setCode('')
    setResults([])
    if (clearPhone) setPhone('')
  }

  return <PublicPageFrame title="আমার নিবন্ধন খুঁজুন" intro="নিবন্ধনের সময় দেওয়া মোবাইল নম্বর যাচাই করে আগের নিবন্ধন ও কার্ড দেখুন।">
    {!lookupSiteKey && !publicPreview ? <section className="notice public-notice">
      <div><h2>এসএমএস অনুসন্ধান এখনো চালু হয়নি</h2>
        <p>আগে পাওয়া কার্ড থাকলে তার QR কোড দিয়ে নিবন্ধনের অবস্থা যাচাই করতে পারেন।</p>
      </div>
      <a href="/verify" className="form-link">কার্ড যাচাই করুন</a>
    </section> : step === 'results' ? <section className="lookup-results" aria-label="নিবন্ধনের ফলাফল">
      <p role="status">{number.format(results.length)}টি নিবন্ধন পাওয়া গেছে।</p>
      {results.map((row, index) => <article className="notice" key={row.registrationId}>
        <h2>{number.format(index + 1)}. {row.name}</h2>
        <p dir="ltr" className="lookup-id">{row.registrationId}</p>
        <dl className="form-total">
          <div><dt>নিবন্ধনের তারিখ</dt><dd>{date.format(new Date(row.createdAt))}</dd></div>
          <div><dt>ব্যাচ</dt><dd>{row.batch?.toLocaleString('bn-BD', { useGrouping: false }) ?? 'প্রযোজ্য নয়'}</dd></div>
          <div><dt>অতিথি</dt><dd>{number.format(row.guestCount)}</dd></div>
          <div><dt>পেমেন্ট</dt><dd>{paymentLabels[row.paymentStatus] ?? row.paymentStatus}</dd></div>
          <div><dt>সর্বমোট</dt><dd>{currency.format(row.totalMinor / 100)}</dd></div>
        </dl>
        {row.downloadUrl
          ? <a className="button" href={row.downloadUrl}>JPEG কার্ড ডাউনলোড করুন</a>
          : <p>JPEG কার্ড এখনো ডাউনলোডের জন্য প্রস্তুত নয়।</p>}
      </article>)}
      <button className="form-link" type="button" onClick={() => reset(true)}>অন্য নম্বর দিয়ে খুঁজুন</button>
    </section> : <form className="notice registration-form lookup-form" onSubmit={submit}>
      {step === 'phone' ? <>
        <p>{publicPreview ? 'পরীক্ষার জন্য ০১৭০০০০০০০০ লিখুন। কোনো এসএমএস পাঠানো হবে না।' : 'নিবন্ধনের সময় দেওয়া মোবাইল নম্বরে একটি যাচাই কোড পাঠানো হবে।'}</p>
        <label className="form-field">মোবাইল নম্বর
          <input required type="tel" autoComplete="tel" placeholder="০১XXXXXXXXX" maxLength={16}
            value={phone} onChange={event => setPhone(event.target.value)} />
        </label>
        <div ref={challengeElement} />
      </> : <>
        {publicPreview ? <p>পরীক্ষামূলক কোড: <strong>১২৩৪৫৬</strong></p> : <p><bdi>{phone}</bdi> নম্বরে এসএমএস পাঠানো হয়েছে।</p>}
        <label className="form-field">ছয় সংখ্যার যাচাই কোড
          <input required autoComplete="one-time-code" inputMode="numeric" pattern="[0-9০-৯]{6}"
            maxLength={6} value={code} onChange={event => setCode(event.target.value)} />
        </label>
      </>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="flex flex-wrap gap-4">
        <button className="button" disabled={busy} type="submit">
          {busy ? 'অপেক্ষা করুন…' : step === 'phone' ? publicPreview ? 'পরীক্ষামূলক কোড দেখুন' : 'যাচাই কোড পাঠান' : 'নিবন্ধন দেখুন'}
        </button>
        {step === 'code' && <button className="form-link" type="button" disabled={busy} onClick={() => reset(false)}>নম্বর বদলান বা নতুন কোড নিন</button>}
      </div>
    </form>}
  </PublicPageFrame>
}
