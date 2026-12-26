import { useEffect, useState } from 'react'
import type { CardSnapshot } from './CardPreview'
import { PublicPageFrame } from './PublicPageFrame'
import { RegistrationSuccess } from './RegistrationSuccess'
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
  const [params] = useState(() => new URLSearchParams(window.location.hash.slice(1)))
  const [busy, setBusy] = useState(params.has('phone') || params.has('signature'))
  const [detail, setDetail] = useState<Details>()
  const [error, setError] = useState('')

  useEffect(() => {
    if (!params.has('phone') && !params.has('signature')) return
    const controller = new AbortController()
    const fields = params.has('signature') ? new URLSearchParams({ token: params.toString() }) : params
    void requestDetails(fields, controller.signal)
      .then(data => {
        if (controller.signal.aborted) return
        if (!data.card || !data.mobile) throw new Error('রেজিস্ট্রেশন কার্ড পাওয়া যায়নি।')
        setDetail({
          mobile: data.mobile,
          card: { ...data.card, category: registrationCategories[data.card.category] ?? 'অন্যান্য' },
        })
      })
      .catch(error => { if (!controller.signal.aborted) setError(error.message) })
      .finally(() => { if (!controller.signal.aborted) setBusy(false) })
    return () => controller.abort()
  }, [params])

  if (detail) return <RegistrationSuccess id={detail.card.id} card={detail.card} mobile={detail.mobile} />
  return <PublicPageFrame title="রেজিস্ট্রেশন কার্ড" intro="মোবাইল নম্বর দিয়ে খুঁজে আপনার কার্ড দেখুন।" tone="blue">
    <div className="lookup-panel private-access">
      {busy && <p role="status">কার্ড খোলা হচ্ছে…</p>}
      {error && <p className="lookup-error form-error" role="alert">{error}</p>}
      <div className="lookup-help"><a className="form-link" href="/my-registration">সার্চে ফিরুন</a></div>
    </div>
  </PublicPageFrame>
}
