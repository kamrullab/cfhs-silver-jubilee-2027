import { useEffect, useRef, useState } from 'react'
import { create } from 'qrcode'
import { entryPassQr, guestEntryPass } from './entryPass'
import type { CardSnapshot, EntryPass } from './entryPass'
import { downloadRegistrationCard, renderRegistrationCard } from './registrationCard'

type Action = 'preview' | 'download' | 'save' | 'email'
const date = new Intl.DateTimeFormat('bn-BD', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Dhaka' })
const emailLabels: Record<string, string> = {
  submitted: 'ইমেইল পাঠানোর জন্য গৃহীত', pending: 'ইমেইল অপেক্ষায়', failed: 'ইমেইল পাঠানোর চেষ্টা ব্যর্থ',
}

function renderAdminCard(pass: EntryPass, time?: Date) {
  const { modules } = create(entryPassQr(pass, window.location.origin).href, { errorCorrectionLevel: 'M' })
  const matrix = Array.from({ length: modules.size }, (_, row) =>
    Array.from({ length: modules.size }, (_, column) => Boolean(modules.get(row, column))),
  )
  return renderRegistrationCard(pass, matrix, time)
}

export function AdminCardActions({ id, code, token, generatedAt, emailStatus, onUpdated }: {
  id: number; code: string; token: string; generatedAt?: string; emailStatus?: string; onUpdated: () => void
}) {
  const [busy, setBusy] = useState<Action>()
  const [status, setStatus] = useState<{ message: string; error: boolean }>()
  const [preview, setPreview] = useState<string>()
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (!preview) return
    dialog.current?.showModal()
    return () => URL.revokeObjectURL(preview)
  }, [preview])

  async function run(action: Action) {
    if (busy) return
    if (action === 'email' && !window.confirm('রেজিস্ট্রেশনে দেওয়া ইমেইল ঠিকানায় নিশ্চিতকরণ ও কার্ড পাঠাবেন?')) return
    setBusy(action)
    setStatus(undefined)
    const auth = { Authorization: 'Bearer ' + token }
    try {
      const response = await fetch('/api/admin/registration-card?id=' + id + '&format=preview', { headers: auth })
      const result = await response.json() as { card?: CardSnapshot; message?: string }
      if (!response.ok || !result.card) throw new Error(result.message ?? 'আইডি কার্ডের তথ্য পাওয়া যায়নি।')
      const card = result.card
      if (action === 'email') {
        const form = new FormData()
        form.set('id', String(id))
        form.set('requestId', crypto.randomUUID())
        for (const pass of [card, ...card.guests.map((_, index) => guestEntryPass(card, index))]) {
          form.append('card', await renderAdminCard(pass), 'card.jpg')
        }
        const response = await fetch('/api/admin/confirmation-resend', {
          method: 'POST', headers: auth, body: form,
        })
        const result = await response.json() as { message?: string }
        if (!response.ok) throw new Error(result.message ?? 'ইমেইল পাঠানো যায়নি।')
        setStatus({ message: result.message ?? 'ইমেইল পাঠানোর জন্য জমা হয়েছে।', error: false })
        onUpdated()
        return
      }
      const jpeg = await renderAdminCard(card, action === 'download' ? new Date() : undefined)
      if (action === 'preview') {
        setPreview(URL.createObjectURL(jpeg))
      } else if (action === 'download') {
        downloadRegistrationCard(jpeg, code)
        setStatus({ message: 'আইডি কার্ড ডাউনলোড শুরু হয়েছে।', error: false })
      } else {
        const query = new URLSearchParams({ id: String(id), requestId: crypto.randomUUID() })
        const saved = await fetch('/api/admin/card-regenerate?' + query, {
          method: 'POST', headers: { ...auth, 'Content-Type': 'image/jpeg' }, body: jpeg,
        })
        if (!saved.ok) {
          const reply = await saved.json().catch(() => null) as { message?: string } | null
          throw new Error(reply?.message ?? 'আইডি কার্ড সংরক্ষণ করা যায়নি।')
        }
        setStatus({ message: 'নতুন আইডি কার্ড সংরক্ষিত হয়েছে।', error: false })
        onUpdated()
      }
    } catch (error) {
      setStatus({ message: error instanceof Error ? error.message : 'কাজটি সম্পন্ন হয়নি। আবার চেষ্টা করুন।', error: true })
    } finally { setBusy(undefined) }
  }

  return <section className="notice admin-panel">
    <h3>আইডি কার্ড ও ইমেইল</h3>
    <p>{generatedAt ? 'সর্বশেষ সংরক্ষিত কার্ড ' + date.format(new Date(generatedAt)) : 'রেজিস্ট্রেশনের তথ্য থেকে আইডি কার্ড তৈরি করুন।'}</p>
    <p>{emailStatus ? emailLabels[emailStatus] : 'ইমেইল পাঠানোর রেকর্ড নেই।'}</p>
    <div className="admin-card-tools">
      <button className="button" type="button" disabled={Boolean(busy)} onClick={() => void run('preview')}>কার্ড দেখুন</button>
      <button type="button" disabled={Boolean(busy)} onClick={() => void run('download')}>ডাউনলোড করুন</button>
      <button type="button" disabled={Boolean(busy)} onClick={() => void run('save')}>কার্ড সংরক্ষণ করুন</button>
      <button type="button" disabled={Boolean(busy)} onClick={() => void run('email')}>নিশ্চিতকরণ ইমেইল পাঠান</button>
    </div>
    {busy && <p role="status">কাজ চলছে…</p>}
    {status && <p role={status.error ? 'alert' : 'status'} className={status.error ? 'form-error' : undefined}>{status.message}</p>}
    <dialog ref={dialog} className="admin-id-preview" onClose={() => setPreview(undefined)} aria-label="আইডি কার্ডের প্রিভিউ">
      <button type="button" className="form-link" onClick={() => dialog.current?.close()}>বন্ধ করুন ×</button>
      {preview && <img src={preview} alt="রেজিস্ট্রেশনের আইডি কার্ড" />}
    </dialog>
  </section>
}
