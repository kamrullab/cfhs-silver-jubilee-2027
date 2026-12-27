import { useState } from 'react'
import { create } from 'qrcode'
import { entryPassQr } from './entryPass'
import type { EntryPass } from './entryPass'
import { downloadRegistrationCard, renderRegistrationCard } from './registrationCard'

type Action = 'registration-card' | 'card-regenerate' | 'confirmation-resend'
const date = new Intl.DateTimeFormat('bn-BD', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Dhaka' })
const emailLabels: Record<string, string> = {
  submitted: 'ইমেইল পাঠানোর জন্য গৃহীত', pending: 'ইমেইল অপেক্ষায়', failed: 'ইমেইল পাঠানোর চেষ্টা ব্যর্থ',
}

export function AdminCardActions({ id, code, token, generatedAt, emailStatus, onUpdated }: {
  id: number; code: string; token: string; generatedAt?: string; emailStatus?: string; onUpdated: () => void
}) {
  const [busy, setBusy] = useState<Action>()
  const [status, setStatus] = useState<{ message: string; error: boolean }>()

  async function run(action: Action) {
    if (busy) return
    if (action === 'confirmation-resend' && !window.confirm('রেজিস্ট্রেশনে সংরক্ষিত ইমেইলে নিশ্চিতকরণ ও আইডি কার্ড আবার পাঠাবেন?')) return
    if (action === 'card-regenerate' && !window.confirm('বর্তমান রেজিস্ট্রেশন তথ্য দিয়ে সংরক্ষিত আইডি কার্ডটি বদলাবেন?')) return
    setBusy(action)
    setStatus(undefined)
    try {
      const get = action === 'registration-card'
      const response = await fetch(get ? `/api/admin/${action}?id=${id}&format=preview` : `/api/admin/${action}`, {
        method: get ? 'GET' : 'POST',
        headers: { Authorization: `Bearer ${token}`, ...(!get ? { 'Content-Type': 'application/json' } : {}) },
        body: get ? undefined : JSON.stringify({ id, requestId: crypto.randomUUID() }),
      })
      if (get && response.ok) {
        const { card } = await response.json() as { card: EntryPass }
        const { modules } = create(entryPassQr(card, window.location.origin).href, { errorCorrectionLevel: 'M' })
        const matrix = Array.from({ length: modules.size }, (_, row) =>
          Array.from({ length: modules.size }, (_, column) => Boolean(modules.get(row, column))),
        )
        downloadRegistrationCard(await renderRegistrationCard(card, matrix, new Date()), code)
        setStatus({ message: 'আইডি কার্ড ডাউনলোড শুরু হয়েছে।', error: false })
      } else {
        const result = await response.json() as { message?: string }
        setStatus({ message: result.message ?? 'কার্ড বা ইমেইলের কাজটি সম্পন্ন করা যায়নি।', error: !response.ok })
        if (response.ok) onUpdated()
      }
    } catch {
      setStatus({ message: 'সার্ভারের উত্তর পাওয়া যায়নি। একই কাজ আবার করার আগে বিস্তারিত লোড করে অবস্থা দেখুন।', error: true })
    } finally { setBusy(undefined) }
  }

  return <section className="notice admin-panel">
    <h3>আইডি কার্ড ও ইমেইল</h3>
    <p>{generatedAt ? `সর্বশেষ সংরক্ষিত কার্ড: ${date.format(new Date(generatedAt))}` : 'রেজিস্ট্রেশনের তথ্য থেকে আইডি কার্ড ডাউনলোড করতে পারবেন।'}</p>
    <p>{emailStatus ? emailLabels[emailStatus] : 'ইমেইল পাঠানোর রেকর্ড নেই।'}</p>
    <div className="flex flex-wrap gap-3">
      <button className="form-link" type="button" disabled={Boolean(busy)} onClick={() => void run('registration-card')}>আইডি কার্ড ডাউনলোড করুন</button>
      <button className="form-link" type="button" disabled={Boolean(busy)} onClick={() => void run('card-regenerate')}>নতুন কার্ড সংরক্ষণ করুন</button>
      <button className="form-link" type="button" disabled={Boolean(busy)} onClick={() => void run('confirmation-resend')}>নিশ্চিতকরণ ইমেইল আবার পাঠান</button>
    </div>
    {busy && <p role="status">কাজ চলছে…</p>}
    {status && <p role={status.error ? 'alert' : 'status'} className={status.error ? 'form-error' : undefined}>{status.message}</p>}
  </section>
}
