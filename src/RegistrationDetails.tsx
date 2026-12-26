import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import type { CardSnapshot } from './CardPreview'
import { PublicPageFrame } from './PublicPageFrame'
import { RegistrationSuccess } from './RegistrationSuccess'
import { asciiDigits } from './formInput'
import { registrationCategories } from './JubileeDetails'

type Details = { card: CardSnapshot; mobile: string }
type Reply = { card?: CardSnapshot; mobile?: string; message?: string }

async function requestDetails(fields: URLSearchParams, signal?: AbortSignal) {
  const response = await fetch('/api/registration/details', { method: 'POST', body: fields, signal })
  const data = await response.json() as Reply
  if (!response.ok) throw new Error(data.message ?? 'রেজিস্ট্রেশনের তথ্য পাওয়া যায়নি।')
  return data
}

export function RegistrationDetails() {
  const [token] = useState(() => window.location.hash.slice(1))
  const [serial] = useState(() => new URLSearchParams(window.location.search).get('serial'))
  const [phone, setPhone] = useState(() => {
    try { return sessionStorage.getItem('cfhs-lookup-phone') ?? '' } catch { return '' }
  })
  const [transaction, setTransaction] = useState('')
  const [busy, setBusy] = useState(Boolean(token))
  const [detail, setDetail] = useState<Details>()
  const [message, setMessage] = useState<{ text: string; error?: boolean }>()

  function show(data: Reply) {
    if (data.card && data.mobile) setDetail({
      mobile: data.mobile,
      card: { ...data.card, category: registrationCategories[data.card.category] ?? 'অন্যান্য' },
    })
    else if (data.message) setMessage({ text: data.message })
  }

  useEffect(() => {
    if (!token) return
    const controller = new AbortController()
    void requestDetails(new URLSearchParams({ token }), controller.signal)
      .then(data => { if (!controller.signal.aborted) show(data) })
      .catch(error => { if (!controller.signal.aborted) setMessage({ text: error.message, error: true }) })
      .finally(() => { if (!controller.signal.aborted) setBusy(false) })
    return () => controller.abort()
  }, [token])

  async function recover(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const email = String(new FormData(event.currentTarget).get('email') ?? '')
    const digits = asciiDigits(phone.trim()).replace(/[\s().-]/g, '')
    const fields = new URLSearchParams({
      phone: digits.startsWith('01') ? `+88${digits}` : digits, email, transaction,
    })
    if (serial && /^\d{3}$/.test(serial)) fields.set('serial', serial)
    setMessage(undefined)
    setBusy(true)
    try { show(await requestDetails(fields)) }
    catch (error) { setMessage({ text: error instanceof Error ? error.message : 'পরে আবার চেষ্টা করুন।', error: true }) }
    finally { setBusy(false) }
  }

  if (detail) return <RegistrationSuccess id={detail.card.id} card={detail.card} mobile={detail.mobile} />
  return <PublicPageFrame title="রেজিস্ট্রেশনের বিস্তারিত" intro="কার্ড ও পুরো নম্বর দেখতে রেজিস্ট্রেশনের তথ্য মিলিয়ে নিন।" tone="blue">
    <div className="lookup-panel private-access">
      {busy && token ? <p role="status">বিস্তারিত খোলা হচ্ছে…</p> : <form className="private-access-form" onSubmit={recover}>
        <label className="form-field">মোবাইল নম্বর<input required type="tel" dir="ltr" autoComplete="tel" placeholder="01XXXXXXXXX" value={phone} onChange={e => setPhone(asciiDigits(e.target.value))} /></label>
        <label className="form-field">রেজিস্ট্রেশনের ইমেইল<input name="email" required type="email" autoComplete="email" placeholder="name@example.com" maxLength={254} /></label>
        <label className="form-field">লেনদেন আইডি<input value={transaction} onChange={e => setTransaction(asciiDigits(e.target.value))} placeholder="Transaction ID" minLength={8} maxLength={128} /><small>লেনদেন আইডি থাকলে এখনই কার্ড খুলতে পারবেন। ঘরটি খালি রাখলে ইমেইলে ব্যক্তিগত লিংক চাইতে পারবেন।</small></label>
        <button className="lookup-submit" disabled={busy}>{busy ? 'তথ্য মিলিয়ে দেখা হচ্ছে…' : transaction.trim() ? 'বিস্তারিত খুলুন' : 'ইমেইলে লিংক পাঠান'}</button>
      </form>}
      {message && <p className={message.error ? 'lookup-error form-error' : 'lookup-outcome'} role={message.error ? 'alert' : 'status'}>{message.text}</p>}
      <div className="lookup-help"><a className="form-link" href="/my-registration">সার্চে ফিরুন</a><a className="form-link" href="/contact">যোগাযোগ</a></div>
    </div>
  </PublicPageFrame>
}
