import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import type { AdminSession } from './AdminPayments'

type Batch = { id: number; passing_year: number; active: boolean; admin_version: number; registration_count: number }
const number = new Intl.NumberFormat('bn-BD', { useGrouping: false })
const digits = (value: string) => value.trim().replace(/[০-৯]/g, digit => String(digit.charCodeAt(0) - 2534))
const blank = { year: '', active: true }

export function AdminBatches({ session, openBatch }: { session: AdminSession; openBatch: (id: number) => void }) {
  const [batches, setBatches] = useState<Batch[]>([])
  const [edit, setEdit] = useState<Batch>()
  const [form, setForm] = useState(blank)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const [loadError, setLoadError] = useState('')
  const [feedback, setFeedback] = useState<{ text: string; error: boolean }>()

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setLoadError('')
    fetch('/api/admin/batches', { headers: { Authorization: `Bearer ${session.token}` }, signal: controller.signal })
      .then(async response => {
        const data = await response.json() as { message?: string; batches?: Batch[] }
        if (controller.signal.aborted) return
        if (!response.ok || !data.batches) setLoadError(data.message ?? 'ব্যাচ লিস্ট পাওয়া যায়নি।')
        else setBatches(data.batches)
      })
      .catch(() => { if (!controller.signal.aborted) setLoadError('ব্যাচ লিস্ট পাওয়া যায়নি।') })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [session.token, refresh])

  function clear() {
    setEdit(undefined)
    setForm(blank)
  }

  async function mutate(operation: 'create' | 'update' | 'delete', batch?: Batch, year?: number) {
    if (saving) return
    setSaving(true)
    setFeedback(undefined)
    try {
      const response = await fetch('/api/admin/batches', {
        method: 'POST', headers: { Authorization: `Bearer ${session.token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ operation, id: batch?.id, version: batch?.admin_version, year, active: form.active }),
      })
      const data = await response.json() as { message?: string }
      if (!response.ok) {
        setFeedback({ text: data.message ?? 'ব্যাচের পরিবর্তন করা যায়নি।', error: true })
        if (response.status === 409 || response.status === 404) setRefresh(value => value + 1)
        return
      }
      setFeedback({
        text: operation === 'create' ? 'নতুন ব্যাচ তৈরি হয়েছে।'
          : operation === 'update' ? 'ব্যাচের পরিবর্তন সংরক্ষিত হয়েছে।' : 'অব্যবহৃত ব্যাচ মুছে ফেলা হয়েছে।',
        error: false,
      })
      if (operation !== 'delete' || batch?.id === edit?.id) clear()
      setRefresh(value => value + 1)
    } catch {
      setFeedback({ text: 'সার্ভারের উত্তর পাওয়া যায়নি। আবার চেষ্টা করার আগে তালিকা লোড করুন।', error: true })
    } finally { setSaving(false) }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const value = digits(form.year)
    const year = Number(value)
    if (!/^\d{4}$/.test(value) || year < 1900 || year > 2200) {
      setFeedback({ text: '১৯০০ থেকে ২২০০-এর মধ্যে চার অঙ্কের পাসের সাল দিন।', error: true })
      return
    }
    if (edit && edit.registration_count > 0 && year !== edit.passing_year
      && !window.confirm('এই ব্যাচে আগের রেজিস্ট্রেশন রয়েছে। পাসের সাল বদলালে তাদের ব্যাচের সালও বদলাবে। চালিয়ে যাবেন?')) return
    void mutate(edit ? 'update' : 'create', edit, year)
  }

  return <div className="admin-report">
    <section className="notice admin-panel">
      <h2 id="admin-section-title">ব্যাচ ম্যানেজমেন্ট</h2>
      <form className="admin-panel" onSubmit={save}>
        <fieldset disabled={saving} className="admin-panel">
          <legend>{edit ? `${number.format(edit.passing_year)} ব্যাচ এডিট` : 'নতুন ব্যাচ তৈরি'}</legend>
          <label className="form-field">পাসের সাল<input name="passingYear" required inputMode="numeric"
            maxLength={4} placeholder="e.g. 2010" value={form.year} onChange={event => setForm({ ...form, year: digits(event.target.value) })} /></label>
          <label><input type="checkbox" checked={form.active} onChange={event => setForm({ ...form, active: event.target.checked })} /> পাবলিক ব্যাচ লিস্টে দেখান</label>
          <div className="flex flex-wrap gap-3">
            <button className="button" type="submit">{saving ? 'অপেক্ষা করুন…' : edit ? 'পরিবর্তন সংরক্ষণ করুন' : 'ব্যাচ তৈরি করুন'}</button>
            {edit && <button className="form-link" type="button" onClick={() => { clear(); setFeedback(undefined) }}>বাতিল</button>}
          </div>
        </fieldset>
      </form>
      {feedback && <p role={feedback.error ? 'alert' : 'status'} className={feedback.error ? 'form-error' : undefined}>{feedback.text}</p>}
    </section>
    <section className="notice admin-panel">
      <h3>ব্যাচ লিস্ট</h3>
      <p>বন্ধ ব্যাচ পাবলিক লিস্টে দেখানো হয় না। সব ব্যাচের প্রাক্তন শিক্ষার্থী পাসের সাল দিয়ে রেজিস্ট্রেশন করতে পারবেন। রেজিস্ট্রেশন আছে এমন ব্যাচ মুছে ফেলা যায় না।</p>
      {loading ? <p role="status">ব্যাচ লিস্ট লোড হচ্ছে…</p> : loadError ? <p role="alert" className="form-error">{loadError}</p> :
        <div className="admin-table-scroll"><table className="admin-table">
          <thead><tr>{['পাসের সাল', 'অবস্থা', 'রেজিস্ট্রেশন', 'ব্যবস্থাপনা'].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody>{batches.length ? batches.map(batch => <tr key={batch.id}>
            <th scope="row">{number.format(batch.passing_year)}</th>
            <td>{batch.active ? 'চালু' : 'বন্ধ'}</td>
            <td><button type="button" className="form-link" disabled={saving} onClick={() => openBatch(batch.id)}>
              {number.format(batch.registration_count)}টি রেজিস্ট্রেশন দেখুন
            </button></td>
            <td><div className="flex flex-wrap gap-3">
              <button type="button" className="form-link" disabled={saving} onClick={() => {
                setEdit(batch); setForm({ year: String(batch.passing_year), active: batch.active }); setFeedback(undefined)
              }}>এডিট</button>
              {batch.registration_count === 0 && <button type="button" className="form-link" disabled={saving} onClick={() => {
                if (window.confirm(`${number.format(batch.passing_year)} সালের অব্যবহৃত ব্যাচটি মুছে ফেলবেন?`)) void mutate('delete', batch)
              }}>মুছে ফেলুন</button>}
            </div></td>
          </tr>) : <tr><td colSpan={4}>কোনো ব্যাচ তৈরি হয়নি।</td></tr>}</tbody>
        </table></div>}
      <button className="form-link" type="button" disabled={loading || saving} onClick={() => {
        clear(); setRefresh(value => value + 1)
      }}>লিস্ট রিফ্রেশ করুন</button>
    </section>
  </div>
}
