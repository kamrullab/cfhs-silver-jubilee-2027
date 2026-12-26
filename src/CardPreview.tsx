import { useEffect, useState } from 'react'
import { create } from 'qrcode'
import { downloadRegistrationCard, renderRegistrationCard } from './registrationCard'
import type { RegistrationCard } from './registrationCard'

export type CardSnapshot = Omit<RegistrationCard, 'registeredAt'> & {
  registeredAt: string
  verificationReference: string
}

export function CardPreview({ snapshot }: { snapshot: CardSnapshot }) {
  const [card, setCard] = useState<{ jpeg: Blob; url: string }>()
  const [loadedUrl, setLoadedUrl] = useState<string>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    let objectUrl: string | undefined

    async function generate() {
      const verifyUrl = new URL('/verify', window.location.origin)
      verifyUrl.searchParams.set('ref', snapshot.verificationReference)
      const { modules } = create(verifyUrl.href, { errorCorrectionLevel: 'M' })
      const matrix = Array.from({ length: modules.size }, (_, row) =>
        Array.from({ length: modules.size }, (_, column) => Boolean(modules.get(row, column))),
      )
      const jpeg = await renderRegistrationCard({
        ...snapshot, registeredAt: new Date(snapshot.registeredAt),
      }, matrix)
      if (!cancelled) {
        objectUrl = URL.createObjectURL(jpeg)
        setCard({ jpeg, url: objectUrl })
      }
    }

    generate().catch(() => { if (!cancelled) setFailed(true) })
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [snapshot, attempt])

  if (failed) return <div>
    <p role="alert">রেজিস্ট্রেশন কার্ড তৈরি করা যায়নি।</p>
    <button type="button" className="form-link" onClick={() => {
      setFailed(false)
      setAttempt(previous => previous + 1)
    }}>আবার চেষ্টা করুন</button>
  </div>
  if (!card) return <p role="status">রেজিস্ট্রেশন কার্ড তৈরি হচ্ছে…</p>
  return <div className="card-preview">
    <a className="success-card-image" href={card.url} target="_blank" rel="noreferrer" aria-label="রেজিস্ট্রেশন কার্ড পূর্ণ আকারে দেখুন">
      <img src={card.url} alt={`রেজিস্ট্রেশন কার্ড ${snapshot.id}`} onLoad={() => setLoadedUrl(card.url)} />
    </a>
    {loadedUrl === card.url && <div className="success-card-tools">
      <button type="button" className="button" onClick={() => downloadRegistrationCard(card.jpeg, snapshot.id)}>
        <span aria-hidden="true">↓</span> কার্ড ডাউনলোড করুন
      </button>
      <button type="button" className="form-link print-action" onClick={() => window.print()}>কার্ড প্রিন্ট করুন</button>
    </div>}
  </div>
}
