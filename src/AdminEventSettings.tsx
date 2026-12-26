import { registrationStatus } from './registrationWindow'
import { useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { useDeadlinePassed } from './registrationDeadline'
import type { AdminSession } from './AdminPayments'

type Pricing = { category: string; active: boolean; registration_fee_minor: number; guest_fee_minor: number; shirt_fee_minor: number; available_sizes: string[] }
type Method = { code: string; active: boolean; instructions_bn: string; destination: Record<string, string> | null }
type Contribution = { id: number; label_bn: string; fixed_amount_minor: number | null; active: boolean }
type Config = {
  event: { event_at: string | null; registration_open: boolean; registration_closes_at: string | null; registration_opens_at: string | null; config_version: number }
  pricing: Pricing[]; methods: Method[]; contributions: Contribution[]
}
export type EventSection = 'event' | 'pricing' | 'method' | 'contribution'
const categories = {
  alumni: 'প্রাক্তন শিক্ষার্থী', student: 'বর্তমান শিক্ষার্থী', teacher: 'শিক্ষক',
  former_teacher: 'প্রাক্তন শিক্ষক', guest: 'অতিথি', other: 'অন্যান্য',
}
const methods = { bkash: 'বিকাশ', nagad: 'নগদ', rocket: 'রকেট', bank: 'ব্যাংক ট্রান্সফার' }
export const eventSections: [EventSection, string][] = [
  ['event','তারিখ ও রেজিস্ট্রেশন'], ['pricing','রেজিস্ট্রেশন ফি ও টি-শার্ট'],
  ['method','পেমেন্ট মাধ্যম'], ['contribution','অনুদান ও অবদান'],
]
const sizes = ['S','M','L','XL','XXL','XXXL']
const accountFields = [['account_name','অ্যাকাউন্টের নাম'],['account_type','অ্যাকাউন্টের ধরন']] as const
const bankFields = [['bank_name','ব্যাংকের নাম'],['account_number','অ্যাকাউন্ট নম্বর'],
  ['branch','শাখা'],['routing_number','রাউটিং নম্বর']] as const
const dhaka = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})
const taka = new Intl.NumberFormat('bn-BD', { style: 'currency', currency: 'BDT', minimumFractionDigits: 0 })
const text = (form: FormData, key: string) => String(form.get(key) ?? '').trim()
const money = (value: string) => /^\d{1,6}(?:\.\d{1,2})?$/.test(value) ? Math.round(Number(value) * 100) : NaN

function Field({ title, children }: { title: string; children: ReactNode }) {
  return <label className="form-field">{title}{children}</label>
}
function Fee({ name, title, amount, optional }: { name: string; title: string; amount?: number | null; optional?: boolean }) {
  return <Field title={title}>
    <input name={name} type="number" inputMode="decimal" placeholder="0.00" min={optional ? '0.01' : '0'} max="100000" step=".01"
      required={!optional} defaultValue={amount == null ? optional ? '' : '0' : String(amount / 100)} />
  </Field>
}

export function AdminEventSettings({ session, initialSection }: { session: AdminSession; initialSection?: EventSection }) {
  const [config, setConfig] = useState<Config>()
  const [section, setSection] = useState<EventSection>(() => initialSection ?? (session.role === 'finance_admin' ? 'pricing' : 'event'))
  useDeadlinePassed(config?.event.registration_closes_at)
  useDeadlinePassed(config?.event.registration_opens_at)
  const [category, setCategory] = useState('alumni')
  const [methodCode, setMethodCode] = useState('bkash')
  const [contributionId, setContributionId] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [feedback, setFeedback] = useState<{ text: string; error: boolean }>()
  const canEditEvent = session.role === 'super_admin' || session.role === 'event_manager'
  const canEditFinance = session.role === 'super_admin' || session.role === 'finance_admin'
  const allowed = eventSections.filter(([key]) => key === 'event' ? canEditEvent : canEditFinance)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setLoadError('')
    fetch('/api/admin/event-settings', { headers: { Authorization: `Bearer ${session.token}` }, signal: controller.signal })
      .then(async response => {
        const data = await response.json() as { settings?: Config; message?: string }
        if (controller.signal.aborted) return
        if (!response.ok || !data.settings) setLoadError(data.message ?? 'ইভেন্ট সেটিংস পাওয়া যায়নি।')
        else setConfig(data.settings)
      })
      .catch(() => { if (!controller.signal.aborted) setLoadError('ইভেন্ট সেটিংস পাওয়া যায়নি।') })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [attempt, session.token])

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!config || busy || loading) return
    setFeedback(undefined)
    const form = new FormData(event.currentTarget)
    const active = form.has('active')
    let values: Record<string, unknown>
    if (section === 'event') {
      if (active !== config.event.registration_open
        && !window.confirm(active ? 'জনসাধারণের জন্য রেজিস্ট্রেশন খুলবেন?' : 'নতুন রেজিস্ট্রেশন বন্ধ করবেন?')) return
      const input = text(form, 'event_at')
      const parsed = input ? new Date(`${input}:00+06:00`) : null
      const openingInput = text(form, 'registration_opens_at')
      const opening = openingInput ? new Date(openingInput + ':00+06:00') : null
      const deadlineInput = text(form, 'registration_closes_at')
      const previous = config.event.registration_closes_at
      const previousInput = previous ? dhaka.format(new Date(previous)).replace(' ', 'T') : ''
      const deadline = deadlineInput ? new Date(deadlineInput + ':00+06:00') : null
      if ((parsed && !Number.isFinite(parsed.valueOf())) || (deadline && !Number.isFinite(deadline.valueOf())) || (opening && !Number.isFinite(opening.valueOf()))) {
        setFeedback({ text: 'তারিখ ও সময় সঠিকভাবে দিন।', error: true }); return
      }
      if (opening && deadline && opening >= deadline) {
        setFeedback({ text: 'শেষ সময় শুরুর সময়ের পরে হতে হবে।', error: true }); return
      }
      values = { active, registration_opens_at: opening?.toISOString() ?? null, event_at: parsed?.toISOString() ?? null,
        registration_closes_at: deadlineInput === previousInput ? undefined : deadline?.toISOString() ?? null }
    } else if (section === 'pricing') {
      const fees = ['registration_fee_minor','guest_fee_minor','shirt_fee_minor']
      values = { active, category, available_sizes: form.getAll('size'),
        ...Object.fromEntries(fees.map(key => [key, money(text(form, key))])) }
    } else if (section === 'method') {
      const fields = methodCode === 'bank' ? [...accountFields, ...bankFields] : [...accountFields, ['number','নম্বর']]
      values = { active, code: methodCode, instructions_bn: text(form, 'instructions_bn'),
        destination: Object.fromEntries(fields.map(([key]) => [key, text(form, key)])) }
    } else {
      const fee = text(form, 'fixed_amount_minor')
      values = { active, id: contributionId ? Number(contributionId) : null, label_bn: text(form, 'label_bn'),
        fixed_amount_minor: fee ? money(fee) : null }
    }
    if (Object.values(values).some(value => typeof value === 'number' && !Number.isFinite(value))) {
      setFeedback({ text: 'টাকার অঙ্ক সঠিকভাবে লিখুন।', error: true }); return
    }
    setBusy(true)
    try {
      const response = await fetch('/api/admin/event-settings', {
        method: 'POST', headers: { Authorization: `Bearer ${session.token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ section, version: config.event.config_version, values }),
      })
      const data = await response.json() as { version?: number; message?: string }
      if (!response.ok || typeof data.version !== 'number') {
        setFeedback({ text: data.message ?? 'সেটিংস সংরক্ষণ করা যায়নি।', error: true }); return
      }
      setFeedback({ text: 'সেটিংস সংরক্ষিত হয়েছে।', error: false })
      setAttempt(value => value + 1)
    } catch {
      setFeedback({ text: 'সার্ভারের উত্তর পাওয়া যায়নি। আবার চেষ্টা করার আগে সেটিংস লোড করুন।', error: true })
    } finally { setBusy(false) }
  }

  const price = config?.pricing.find(row => row.category === category)
  const method = config?.methods.find(row => row.code === methodCode)
  const contribution = config?.contributions.find(row => String(row.id) === contributionId)
  return <section className="notice admin-panel">
    <h2 id="admin-section-title">ইভেন্ট সেটিংস</h2>
    <nav className="admin-sections" aria-label="ইভেন্ট সেটিংসের বিভাগ">
      {allowed.map(([key, title]) => <button type="button" key={key} disabled={busy} aria-pressed={key === section}
        onClick={() => { setSection(key); setFeedback(undefined) }}>{title}</button>)}
    </nav>
    {loading ? <p role="status">সেটিংস লোড হচ্ছে…</p> : loadError || !config
      ? <p className="form-error" role="alert">{loadError || 'সেটিংস পাওয়া যায়নি।'}</p>
      : <>
        <p>রেজিস্ট্রেশন এখন <strong>{{ open: 'খোলা', scheduled: 'শুরুর অপেক্ষায়', ended: 'সময়সীমা শেষ', closed: 'বন্ধ' }[registrationStatus(config.event)]}</strong>।</p>
        {section === 'pricing' && <Field title="রেজিস্ট্রেশনের ধরন">
          <select value={category} disabled={busy} onChange={event => { setCategory(event.target.value); setFeedback(undefined) }}>
            {Object.entries(categories).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </Field>}
        {section === 'method' && <Field title="পেমেন্ট মাধ্যম">
          <select value={methodCode} disabled={busy} onChange={event => { setMethodCode(event.target.value); setFeedback(undefined) }}>
            {Object.entries(methods).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </Field>}
        {section === 'contribution' && <Field title="অবদানের খাত">
          <select value={contributionId} disabled={busy} onChange={event => { setContributionId(event.target.value); setFeedback(undefined) }}>
            <option value="">Create new contribution</option>
            {config.contributions.map(row => <option key={row.id} value={row.id}>
              {row.label_bn} · {row.fixed_amount_minor === null ? 'নিজের মতো পরিমাণ' : taka.format(row.fixed_amount_minor / 100)}
            </option>)}
          </select>
        </Field>}
        <form className="admin-panel" onSubmit={save} key={`${config.event.config_version}-${section}-${category}-${methodCode}-${contributionId}`}>
          <fieldset disabled={busy} className="admin-panel">
            {section === 'event' && <>
              <Field title="ইভেন্টের তারিখ ও সময় (বাংলাদেশ সময়)">
                <input type="datetime-local" name="event_at" min="1900-01-01T00:00" max="2200-12-31T23:59"
                  defaultValue={config.event.event_at ? dhaka.format(new Date(config.event.event_at)).replace(' ', 'T') : ''} />
              </Field>
              <p>তারিখ ঠিক না হলে খালি রাখুন। তারিখ প্রকাশিত হলে হোমপেজে কাউন্টডাউন দেখা যাবে।</p>
              <Field title="রেজিস্ট্রেশনের শুরুর তারিখ ও সময় (বাংলাদেশ সময়)">
                <input type="datetime-local" name="registration_opens_at" min="1900-01-01T00:00" max="2200-12-31T23:59"
                  defaultValue={config.event.registration_opens_at ? dhaka.format(new Date(config.event.registration_opens_at)).replace(' ', 'T') : ''} />
              </Field>
              <Field title="রেজিস্ট্রেশনের শেষ তারিখ ও সময় (বাংলাদেশ সময়)">
                <input type="datetime-local" name="registration_closes_at" min="1900-01-01T00:00" max="2200-12-31T23:59"
                  defaultValue={config.event.registration_closes_at ? dhaka.format(new Date(config.event.registration_closes_at)).replace(' ', 'T') : ''} />
              </Field>
              <p>নিচের সুইচ চালু রাখলে নির্ধারিত সময়ে ফর্ম নিজে খুলবে ও বন্ধ হবে। যে সময়ের সীমা লাগবে না, সেই ঘর খালি রাখুন।</p>
              <label><input name="active" type="checkbox" defaultChecked={config.event.registration_open} /> জনসাধারণের জন্য রেজিস্ট্রেশন চালু রাখুন</label>
            </>}
            {section === 'pricing' && <>
              <div className="form-grid">
                <Fee name="registration_fee_minor" title="নিজের রেজিস্ট্রেশন ফি (টাকা)" amount={price?.registration_fee_minor} />
                <Fee name="guest_fee_minor" title="প্রতি অতিথির ফি (টাকা)" amount={price?.guest_fee_minor} />
                <Fee name="shirt_fee_minor" title="প্রতি টি-শার্টের ফি (টাকা)" amount={price?.shirt_fee_minor} />
              </div>
              <fieldset className="admin-filters"><legend>যেসব সাইজ দেওয়া হবে</legend>
                {sizes.map(size => <label key={size}><input name="size" type="checkbox" value={size} defaultChecked={price?.available_sizes.includes(size)} /> {size}</label>)}
              </fieldset>
              <label><input name="active" type="checkbox" defaultChecked={price?.active} /> এই ধরনের রেজিস্ট্রেশন চালু রাখুন</label>
            </>}
            {section === 'method' && <>
              <p>এখানে দেওয়া প্রাপকের তথ্য রেজিস্ট্রেশন ফর্মে প্রকাশিত হবে।</p>
              <div className="form-grid">
                {(methodCode === 'bank' ? [...accountFields, ...bankFields] : [...accountFields, ['number','পেমেন্ট নম্বর']]).map(([key, title]) =>
                  <Field key={key} title={title}><input name={key} placeholder={key.replaceAll('_', ' ')} maxLength={160} defaultValue={method?.destination?.[key] ?? ''} /></Field>)}
              </div>
              <Field title="পেমেন্টের নির্দেশনা"><textarea name="instructions_bn" placeholder="Payment instructions" rows={4} maxLength={2000} defaultValue={method?.instructions_bn ?? ''} /></Field>
              <label><input name="active" type="checkbox" defaultChecked={method?.active} /> এই পেমেন্ট মাধ্যম চালু রাখুন</label>
            </>}
            {section === 'contribution' && <>
              <Field title="খাতের নাম"><input name="label_bn" placeholder="Contribution name" required maxLength={120} defaultValue={contribution?.label_bn ?? ''} /></Field>
              <Fee name="fixed_amount_minor" title="নির্ধারিত অঙ্ক (টাকা, ঐচ্ছিক)" amount={contribution?.fixed_amount_minor} optional />
              <p>অঙ্ক খালি রাখলে পার্টিসিপ্যান্ট নিজের মতো করে পরিমাণ দিতে পারবেন।</p>
              <label><input name="active" type="checkbox" defaultChecked={contribution?.active} /> রেজিস্ট্রেশন ফর্মে খাতটি দেখান</label>
            </>}
            <button type="submit" className="button">{busy ? 'সংরক্ষণ হচ্ছে…' : 'সেটিংস সংরক্ষণ করুন'}</button>
          </fieldset>
        </form>
      </>}
    {feedback && <p role={feedback.error ? 'alert' : 'status'} className={feedback.error ? 'form-error' : undefined}>{feedback.text}</p>}
    <button className="form-link" type="button" disabled={loading || busy} onClick={() => {
      setFeedback(undefined); setAttempt(value => value + 1)
    }}>সেটিংস রিফ্রেশ করুন</button>
  </section>
}
