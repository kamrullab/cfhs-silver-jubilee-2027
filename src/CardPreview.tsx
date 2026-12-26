import { useEffect, useRef, useState } from 'react'
import { create, toDataURL } from 'qrcode'
import { downloadRegistrationCard, formatCardDownloadTime, renderRegistrationCard } from './registrationCard'
import type { RegistrationCard } from './registrationCard'

export type CardSnapshot = Omit<RegistrationCard, 'registeredAt'> & {
  registeredAt: string
  verificationReference: string
}

export function CardPreview({ snapshot }: { snapshot: CardSnapshot }) {
  const [card, setCard] = useState<{ matrix: boolean[][]; url: string; qrUrl: string }>()
  const qrDialog = useRef<HTMLDialogElement>(null)
  const [loadedUrl, setLoadedUrl] = useState<string>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [downloading, setDownloading] = useState(false)
  const [downloadedAt, setDownloadedAt] = useState<Date>()
  const [downloadFailed, setDownloadFailed] = useState(false)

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
      const qrUrl = await toDataURL(verifyUrl.href, { errorCorrectionLevel: 'M', margin: 4, scale: 8 })
      if (!cancelled) {
        objectUrl = URL.createObjectURL(jpeg)
        setCard({ matrix, url: objectUrl, qrUrl })
      }
    }

    generate().catch(() => { if (!cancelled) setFailed(true) })
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [snapshot, attempt])

  async function download() {
    if (!card || downloading) return
    setDownloading(true)
    setDownloadFailed(false)
    const time = new Date()
    try {
      const jpeg = await renderRegistrationCard({ ...snapshot, registeredAt: new Date(snapshot.registeredAt) }, card.matrix, time)
      downloadRegistrationCard(jpeg, snapshot.id)
      setDownloadedAt(time)
    } catch {
      setDownloadFailed(true)
    } finally {
      setDownloading(false)
    }
  }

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
    {loadedUrl === card.url && <>
      <div><button type="button" className="form-link success-qr-zoom" onClick={() => qrDialog.current?.showModal()}>QR বড় করে দেখুন</button></div>
      <dialog ref={qrDialog} className="success-qr-dialog" aria-label="রেজিস্ট্রেশনের QR">
        <img src={card.qrUrl} alt="স্ক্যান করার জন্য রেজিস্ট্রেশনের QR" />
        <button type="button" className="form-link" onClick={() => qrDialog.current?.close()}>বন্ধ করুন</button>
      </dialog>
      <div className="success-card-tools">
      <button type="button" className="button" disabled={downloading} onClick={() => void download()}>
        <span aria-hidden="true">↓</span> {downloading ? 'তৈরি হচ্ছে…' : 'কার্ড ডাউনলোড করুন'}
      </button>
      <button type="button" className="form-link print-action" onClick={() => window.print()}>কার্ড প্রিন্ট করুন</button>
      </div>
    </>}
    {downloadedAt && <p className="success-download-time" role="status">
      ডাউনলোডের সময় <time dateTime={downloadedAt.toISOString()}>{formatCardDownloadTime(downloadedAt)}</time>
    </p>}
    {downloadFailed && <p className="form-error" role="alert">কার্ড ডাউনলোড করা যায়নি। আবার চেষ্টা করুন।</p>}
  </div>
}
