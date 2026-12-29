import { registrationPortrait } from './registrationPortrait'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { RegistrationSuccess } from './RegistrationSuccess'
import type { CardSnapshot } from './CardPreview'
import { PublicPageFrame } from './PublicPageFrame'
import { publicPreview } from './publicPreview'
import { formatRegistrationDeadline } from './registrationDeadline'
import { RegistrationCountdown, useHomeContent } from './PortalContent'
import { JubileeFees, registrationCategories as categories } from './JubileeDetails'
import { asciiDigits } from './formInput'
import { PaymentMethods } from './PaymentMethods'
import type { PaymentMethod } from './PaymentMethods'

const steps = ['ব্যক্তিগত তথ্য', 'অতিথি ও টি-শার্ট', 'অনুদান ও ফি', 'পেমেন্ট']
const stepHints = [
  'নিজের তথ্য, রেজিস্ট্রেশনের ধরন ও অতিথির সংখ্যা দিন।',
  'নিজের টি-শার্টের মাপ বেছে নিন। অতিথি থাকলে তাঁদের তথ্য ও মাপ দিন।',
  'ফি মিলিয়ে নিন। অনুদান দিতে চাইলে এখানেই যোগ করুন।',
  'পেমেন্ট মাধ্যম বেছে নিয়ে লেনদেনের তথ্য দিন।',
]
const taka = new Intl.NumberFormat('bn-BD', { style: 'currency', currency: 'BDT', minimumFractionDigits: 0 })

type Price = {
  category: string
  registration_fee_minor: number
  guest_fee_minor: number
  shirt_fee_minor: number
  available_sizes: string[]
}
type Options = {
  open: true
  batches: { id: number; passing_year: number }[]
  pricing: Price[]
  paymentMethods: PaymentMethod[]
  contributions: { id: number; label_bn: string; fixed_amount_minor: number | null }[]
}
type Guest = { key: string; full_name: string; relationship: string; shirt_size: string }
type Turnstile = {
  render: (element: HTMLElement, options: Record<string, unknown>) => string
  remove: (id: string) => void
}

function RegistrationFeeDialog({ entries }: { entries: [string, string][] }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [seconds, setSeconds] = useState(5)
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    dialog.showModal()
    const closesAt = Date.now() + 5000
    const timer = window.setInterval(() => {
      const remaining = Math.ceil((closesAt - Date.now()) / 1000)
      if (remaining > 0) setSeconds(remaining)
      else dialog.close()
    }, 100)
    const stop = () => window.clearInterval(timer)
    dialog.addEventListener('close', stop, { once: true })
    return () => { stop(); dialog.removeEventListener('close', stop); dialog.close() }
  }, [])
  return <dialog ref={dialogRef} className="registration-fee-dialog" aria-label="রেজিস্ট্রেশন ফি"
    aria-describedby="registration-fee-hint">
    <button className="registration-fee-close" type="button" aria-label="ফি পপআপ বন্ধ করুন" onClick={() => dialogRef.current?.close()}>×</button>
    <img src="/jubilee-logo.png" alt="" width={400} height={400} />
    <JubileeFees entries={entries} />
    <p id="registration-fee-hint">ফর্ম খুলবে <strong role="timer" aria-live="off">{seconds.toLocaleString('bn-BD')}</strong> সেকেন্ড পর</p>
    <div className="registration-fee-progress" aria-hidden="true" />
  </dialog>
}

function ShirtChoices({ label, name, sizes, value, onChange }: {
  label: string; name: string; sizes: string[]; value: string; onChange: (size: string) => void
}) {
  if (!sizes.length) return null
  return <fieldset className="registration-shirt">
    <legend>{label} <span className="required-mark" aria-hidden="true">*</span></legend>
    <div className="registration-shirt-options">
      {sizes.map(size => <label key={size}>
        <input type="radio" name={name} value={size} required checked={value === size} onChange={() => onChange(size)} />
        <span>{size}</span>
      </label>)}
    </div>
  </fieldset>
}

function Field({ label, children, required = false }: { label: string; children: ReactNode; required?: boolean }) {
  return <label className="form-field"><span>{label}{required && <> <span className="required-mark" aria-hidden="true">*</span></>}</span>{children}</label>
}

export function Registration() {
  const { open, deadline, opensAt, status } = useHomeContent()
  const [options, setOptions] = useState<Options>()
  const [availability, setAvailability] = useState<'loading' | 'closed' | 'unavailable' | 'setup_pending'>('loading')
  const [previewDone, setPreviewDone] = useState(false)
  const [optionsAttempt, setOptionsAttempt] = useState(0)
  const previewMode = publicPreview || (import.meta.env.DEV && !import.meta.env.VITE_PAGES_API_ORIGIN)
  const preview = previewMode
  const [step, setStep] = useState(0)
  const stepHeading = useRef<HTMLHeadingElement>(null)
  const previousStep = useRef(step)
  useEffect(() => {
    if (previousStep.current === step) return
    previousStep.current = step
    stepHeading.current?.focus({ preventScroll: true })
    stepHeading.current?.scrollIntoView({ block: 'start' })
  }, [step])
  const [person, setPerson] = useState({
    full_name: '', mobile_e164: '', email: '', mailing_address: '', category: '',
    passing_year: '', class_name: '', occupation: '', shirt_size: '',
  })
  const [guestCount, setGuestCount] = useState('')
  const [guestDrafts, setGuestDrafts] = useState<Guest[]>([])
  const allowsGuests = Boolean(person.category) && person.category !== 'guest' && person.category !== 'other'
  const guests = allowsGuests ? guestDrafts.slice(0, Math.max(0, Number(guestCount))) : []
  const [amounts, setAmounts] = useState<Partial<Record<number, string>>>({})
  const [methodCode, setMethodCode] = useState('')
  const hasPaymentMethod = Boolean(methodCode)
  const [sender, setSender] = useState('')
  const [transaction, setTransaction] = useState('')
  const [portrait, setPortrait] = useState<string>()
  const [portraitError, setPortraitError] = useState(false)
  const [portraitBusy, setPortraitBusy] = useState(false)
  const [screenshot, setScreenshot] = useState<File>()
  const [token, setToken] = useState('')
  const [challenge, setChallenge] = useState(0)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [id, setId] = useState('')
  const [card, setCard] = useState<CardSnapshot>()
  const [submissionKey] = useState(() => crypto.randomUUID())
  const price = options?.pricing.find(item => item.category === person.category)
  const dirty = Boolean(person.full_name || person.mobile_e164 || person.email || step > 0)

  useEffect(() => {
    const controller = new AbortController()
    if (previewMode) {
      void import('./registrationPreview').then(({ registrationPreview }) => {
        if (controller.signal.aborted) return
        setOptions(registrationPreview)
      }).catch(() => { if (!controller.signal.aborted) setAvailability('unavailable') })
      return () => controller.abort()
    }
    let pending = false
    const refresh = async () => {
      if (pending || document.hidden) return
      pending = true
      try {
        const response = await fetch('/api/registration/options', { signal: controller.signal, cache: 'no-store' })
        const data = await response.json()
        if (controller.signal.aborted) return
        if (data.code === 'setup_pending') setAvailability('setup_pending')
        else if (!response.ok) throw new Error()
        else if (data.open) {
          setOptions(data as Options)
          setAvailability('loading')
        } else {
          setOptions(undefined)
          setAvailability('closed')
        }
      } catch {
        if (!controller.signal.aborted) setAvailability('unavailable')
      } finally { pending = false }
    }
    void refresh()
    const timer = window.setInterval(refresh, 15_000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      controller.abort()
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [optionsAttempt, previewMode, status])

  useEffect(() => {
    if (!dirty || id || previewDone) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty, id, previewDone])

  useEffect(() => {
    if (step !== 3 || id || preview || !hasPaymentMethod) return
    const siteKey = (import.meta as ImportMeta & { env?: Record<string, string> }).env?.VITE_TURNSTILE_SITE_KEY
    const target = document.getElementById('registration-challenge')
    if (!siteKey || !target) {
      setError('নিরাপত্তা যাচাই সেবা এখনো চালু হয়নি।')
      return
    }
    const browser = window as Window & { turnstile?: Turnstile }
    const script = document.createElement('script')
    let widget: string | undefined
    const render = () => {
      widget = browser.turnstile?.render(target, {
        sitekey: siteKey, action: 'registration',
        callback: (response: string) => setToken(response),
        'expired-callback': () => setToken(''),
        'error-callback': () => setToken(''),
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
      if (widget !== undefined) browser.turnstile?.remove(widget)
      script.remove()
    }
  }, [step, challenge, id, preview, hasPaymentMethod])

  function update(name: keyof typeof person, value: string | boolean) {
    setPerson(previous => ({ ...previous, [name]: value }))
  }

  function updateGuest(key: string, name: keyof Omit<Guest, 'key'>, value: string) {
    setGuestDrafts(previous => previous.map(guest => guest.key === key ? { ...guest, [name]: value } : guest))
  }

  function updateGuestCount(value: string) {
    setGuestCount(value)
    const count = Math.min(25, Math.max(0, Math.floor(Number(value))))
    setGuestDrafts(previous => {
      const missing = count - previous.length
      if (missing <= 0 || !Number.isFinite(missing)) return previous
      return [...previous, ...Array.from({ length: missing }, () => ({
        key: crypto.randomUUID(), full_name: '', relationship: '', shirt_size: '',
      }))]
    })
  }

  const contributions = options?.contributions.flatMap(option => {
    const value = amounts[option.id]
    if (value === undefined) return []
    const minor = option.fixed_amount_minor ?? Math.round(Number(value) * 100)
    return Number.isSafeInteger(minor) && minor > 0 ? [{ option_id: option.id, amount_minor: minor }] : []
  }) ?? []
  const shirtCount = Number(Boolean(person.shirt_size)) + guests.filter(guest => guest.shirt_size).length
  const ownFee = price?.registration_fee_minor ?? 0
  const guestFee = guests.length * (price?.guest_fee_minor ?? 0)
  const shirtFee = shirtCount * (price?.shirt_fee_minor ?? 0)
  const extraFee = contributions.reduce((sum, item) => sum + item.amount_minor, 0)
  const feeSummary = price && <dl className="registration-fee-summary form-total" aria-live="polite">
    {guests.length > 0 && <div><dt>অতিথির ফি ({guests.length.toLocaleString('bn-BD')} জন)</dt><dd>{taka.format(guestFee / 100)}</dd></div>}
    {step > 0 && <>
      <div><dt>নিজের রেজিস্ট্রেশন</dt><dd>{taka.format(ownFee / 100)}</dd></div>
      {shirtFee > 0 && <div><dt>টি-শার্ট</dt><dd>{taka.format(shirtFee / 100)}</dd></div>}
      {extraFee > 0 && <div><dt>অতিরিক্ত অবদান</dt><dd>{taka.format(extraFee / 100)}</dd></div>}
    </>}
    <div><dt>{step === 3 ? 'পরিশোধের মোট টাকা' : 'সর্বমোট'}</dt><dd>{taka.format((ownFee + guestFee + shirtFee + extraFee) / 100)}</dd></div>
  </dl>

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setError('')
    const passingYear = asciiDigits(person.passing_year.trim())
    if (step === 0 && person.category === 'alumni'
      && (!/^\d{4}$/.test(passingYear) || Number(passingYear) < 1900 || Number(passingYear) > 2027)) {
      setError('পাসের সাল চার অঙ্কে লিখুন (১৯০০–২০২৭)।')
      return
    }
    if (step < 3) {
      if (step === 0) {
        const fields = new FormData(event.currentTarget)
        const mobile = asciiDigits(String(fields.get('tel') ?? '')).replace(/[\s().-]/g, '')
        if (!/^\+?[0-9]{8,15}$/.test(mobile)) {
          setError('সঠিক মোবাইল নম্বর দিন।')
          return
        }
        setPerson(previous => ({
          ...previous,
          full_name: String(fields.get('name') ?? ''),
          mobile_e164: mobile,
          email: String(fields.get('email') ?? ''),
          mailing_address: String(fields.get('street-address') ?? ''),
        }))
      }
      setStep(step + 1)
      return
    }
    if (preview) {
      setPreviewDone(true)
      return
    }
    if (!transaction.trim() && !screenshot) {
      setError('লেনদেন আইডি অথবা পেমেন্টের ছবি দিন।')
      return
    }
    if (!token) {
      setError('নিরাপত্তা যাচাই সম্পন্ন করুন।')
      return
    }
    setBusy(true)
    const form = new FormData()
    form.set('idempotency_key', submissionKey)
    form.set('turnstile_token', token)
    if (portrait) form.set('portrait', portrait)
    if (screenshot) form.set('screenshot', screenshot)
    const phone = asciiDigits(person.mobile_e164.trim())
    form.set('registration', JSON.stringify({
      person: {
        ...person, mobile_e164: phone.startsWith('01') ? `+88${phone}` : phone,
        passing_year: person.category === 'alumni' ? passingYear : null, shirt_size: person.shirt_size || null,
      },
      guests: guests.map(({ full_name, relationship, shirt_size }) =>
        ({ full_name, relationship, shirt_size: shirt_size || null })),
      contributions,
      payment: { method_code: methodCode, sender_reference: sender, transaction_id: transaction },
    }))
    try {
      const response = await fetch('/api/registration/submit', { method: 'POST', body: form })
      const result = await response.json() as { registrationId?: string; message?: string; card?: CardSnapshot }
      if (!response.ok || !result.registrationId) {
        setError(result.message ?? 'রেজিস্ট্রেশন জমা দেওয়া যায়নি। আবার চেষ্টা করুন।')
      } else {
        setCard(result.card)
        setId(result.registrationId)
        window.history.replaceState(null, '', '/registration/success')
        window.scrollTo(0, 0)
      }
    } catch {
      setError('রেজিস্ট্রেশন জমা দেওয়া যায়নি। একই ফর্ম থেকে আবার চেষ্টা করুন।')
    } finally {
      setBusy(false)
      setToken('')
      setChallenge(previous => previous + 1)
    }
  }

  if (id) return <RegistrationSuccess id={id} card={card} />
  const scheduled = !preview && status === 'scheduled'
  const ended = !preview && status === 'ended'
  const closed = !preview && (open === false || availability === 'closed')
  const closedTitle = scheduled ? 'রেজিস্ট্রেশন শিগগিরই শুরু হবে'
    : ended ? 'রেজিস্ট্রেশনের সময় শেষ' : 'অনলাইন রেজিস্ট্রেশন বন্ধ'
  const hasForm = !closed && Boolean(options?.pricing.length && options?.paymentMethods.length)
  return <PublicPageFrame registration title="রজতজয়ন্তী রেজিস্ট্রেশন"
    intro={closed ? closedTitle + '।' : deadline && status !== 'open' && (options || open)
      ? 'রেজিস্ট্রেশন চলছে। শেষ হবে ' + formatRegistrationDeadline(deadline) + ' (বাংলাদেশ সময়)।'
      : options ? 'রেজিস্ট্রেশন চলছে।' : ''}>
    {hasForm && options && <RegistrationFeeDialog entries={options.pricing.map(price => [
      categories[price.category], taka.format(price.registration_fee_minor / 100),
    ])} />}
    {!closed && !options && availability === 'loading' ? <p className="sr-only" role="status">রেজিস্ট্রেশনের তথ্য আনা হচ্ছে…</p> :
    <div className={hasForm && !previewDone ? 'registration-layout' : 'registration-layout registration-layout-stacked'}>
    <div className="registration-main">
    {!preview && <RegistrationCountdown status={status} deadline={deadline} opensAt={opensAt} />}
    {preview && <p className="notice preview-notice" role="status">পরীক্ষামূলক ফর্ম। ব্যাচ ও ফি শুধু উদাহরণ। কোনো তথ্য সার্ভারে জমা হবে না।</p>}
    {previewDone ? <section className="notice" role="status">
      <h2>ফর্মের পরীক্ষামূলক ধাপ শেষ</h2>
      <p>লাইভ রেজিস্ট্রেশন জমা হয়নি।</p>
      <button className="button" type="button" onClick={() => { setPreviewDone(false); setStep(0) }}>প্রথম ধাপে ফিরুন</button>
    </section> : closed || !options ? <section className="notice registration-state" role="status">
      <h2>{closed
        ? closedTitle : availability === 'setup_pending' ? 'অনলাইন রেজিস্ট্রেশন এখনো চালু হয়নি' : 'রেজিস্ট্রেশনের তথ্য পাওয়া যাচ্ছে না'}</h2>
        <p>{availability === 'setup_pending' ? 'আয়োজকেরা রেজিস্ট্রেশন খুললে ফি, ব্যাচ ও পেমেন্টের নির্দেশনা এখানে দেখা যাবে। আপাতত কোনো টাকা পাঠাবেন না।'
          : scheduled && opensAt ? 'ফর্ম খুলবে ' + formatRegistrationDeadline(opensAt) + ' (বাংলাদেশ সময়)।'
          : ended ? 'আগে রেজিস্ট্রেশন করলে আপনার কার্ড ও তথ্য খুঁজে নিতে পারবেন।'
          : closed ? 'রেজিস্ট্রেশনের বিষয়ে আয়োজকদের সঙ্গে যোগাযোগ করুন।'
          : 'রেজিস্ট্রেশন সেবায় সাময়িক সমস্যা হচ্ছে। পরে আবার চেষ্টা করুন।'}</p>
        {!closed && availability === 'unavailable' && <button className="button" type="button" onClick={() => {
          setAvailability('loading')
          setOptionsAttempt(previous => previous + 1)
        }}>আবার চেষ্টা করুন</button>}
        <div className="registration-state-actions">
          {ended && <a className="registration-preview-action" href="/my-registration">আমার রেজিস্ট্রেশন খুঁজুন</a>}
          {import.meta.env.DEV && <a className="registration-preview-action" href="/registration?preview=1">নমুনা ফর্ম দেখুন <span aria-hidden="true">→</span></a>}
          <a href="/schedule">ইভেন্ট শিডিউল</a>
          <a href="/contact">যোগাযোগ <span aria-hidden="true">→</span></a>
        </div>
    </section> :
      !options.pricing.length || !options.paymentMethods.length ?
        <section className="notice registration-state" role="status"><h2>ফি ও পেমেন্টের তথ্য প্রকাশিত হয়নি</h2>
          <p>আয়োজকেরা নির্দেশনা প্রকাশ করলে রেজিস্ট্রেশন করতে পারবেন।</p></section> :
        <form className="registration-form notice" onSubmit={submit}>
          <progress className="registration-progress" value={step + 1} max={steps.length} aria-label="রেজিস্ট্রেশনের অগ্রগতি" />
          <ol className="registration-steps" aria-label="রেজিস্ট্রেশনের ধাপ">
            {steps.map((title, index) => <li key={title} aria-current={step === index ? 'step' : undefined} data-complete={index < step}>
              <span className="registration-step-number" aria-hidden="true">{(index + 1).toLocaleString('bn-BD')}</span>
              <span>{title}</span>
            </li>)}
          </ol>
          <div className="registration-step-heading">
            <h2 ref={stepHeading} tabIndex={-1}>{steps[step]}</h2>
            <p>{stepHints[step]}</p>
          </div>
          {step === 0 && <div className="form-grid">
            <div className="registration-portrait">
              {portrait ? <img src={portrait} alt="পরিচয়পত্রের ছবির প্রিভিউ" /> : <span className="registration-avatar" aria-hidden="true" />}
              <Field label="পরিচয়পত্রের ছবি (ঐচ্ছিক)">
                <input type="file" accept="image/jpeg,image/png,image/webp" disabled={portraitBusy}
                  onChange={async event => {
                    const file = event.currentTarget.files?.[0]
                    event.currentTarget.value = ''
                    if (!file) return
                    setPortraitBusy(true); setPortraitError(false)
                    try { setPortrait(await registrationPortrait(file)) }
                    catch { setPortraitError(true) }
                    finally { setPortraitBusy(false) }
                  }} />
                <small>{portraitBusy ? 'ছবি প্রস্তুত হচ্ছে…' : 'ছবি না দিলে অ্যাভাটার থাকবে।'}</small>
              </Field>
              {portrait && <button type="button" className="form-link" disabled={portraitBusy} onClick={() => setPortrait(undefined)}>ছবি সরান</button>}
              {portraitError && <small className="form-error" role="alert">৫ এমবির মধ্যে JPG, PNG বা WebP ছবি বেছে নিন।</small>}
            </div>

            <Field label="সম্পূর্ণ নাম" required><input id="registration-name" name="name" autoComplete="name" maxLength={160} placeholder="Full name" required value={person.full_name} onChange={e => update('full_name', e.target.value)} /></Field>
            <Field label="মোবাইল নম্বর" required><input id="registration-tel" name="tel" type="tel" autoComplete="tel" placeholder="01XXXXXXXXX" dir="ltr" required value={person.mobile_e164} onChange={e => update('mobile_e164', asciiDigits(e.target.value))} /></Field>
            <Field label="ইমেইল" required><input id="registration-email" name="email" type="email" autoComplete="email" placeholder="name@example.com" maxLength={254} required value={person.email} onChange={e => update('email', e.target.value)} /></Field>
            <Field label="ঠিকানা" required><input id="registration-address" name="street-address" autoComplete="street-address" placeholder="Street address" maxLength={500} required value={person.mailing_address} onChange={e => update('mailing_address', e.target.value)} /></Field>
            <Field label="রেজিস্ট্রেশনের ধরন" required><select required value={person.category} onChange={e => {
              setPerson(previous => ({ ...previous, category: e.target.value, passing_year: '', class_name: '', shirt_size: '' }))
              setGuestDrafts(previous => previous.map(guest => ({ ...guest, shirt_size: '' })))
            }}><option value="">রেজিস্ট্রেশনের ধরন নির্বাচন করুন</option>
              {options.pricing.map(item => <option key={item.category} value={item.category}>{categories[item.category]}</option>)}
            </select></Field>
            {person.category === 'alumni' && <Field label="ব্যাচ / পাসের সাল" required>
              <input required inputMode="numeric" maxLength={4} pattern="[0-9]{4}" placeholder="e.g. 2010"
                value={person.passing_year} onChange={e => update('passing_year', asciiDigits(e.target.value))} />
            </Field>}
            {person.category === 'student' && <Field label="শ্রেণি" required><input required maxLength={80} placeholder="e.g. Class 10" value={person.class_name} onChange={e => update('class_name', e.target.value)} /></Field>}
            <Field label="পেশা (ঐচ্ছিক)"><input maxLength={160} placeholder="Occupation" value={person.occupation} onChange={e => update('occupation', e.target.value)} /></Field>
            {price && allowsGuests && <Field label="অতিথির সংখ্যা">
              <input className="registration-guest-count" type="number" inputMode="numeric" min="0" max="25" step="1"
                placeholder="0" value={guestCount} onChange={e => updateGuestCount(e.target.value)} />
              <small>অতিথি থাকলে সংখ্যা লিখুন। সর্বোচ্চ ২৫ জন।</small>
            </Field>}
          </div>}
          {step === 1 && <>
            <ShirtChoices label="আপনার টি-শার্টের মাপ বেছে নিন" name="participant-shirt" sizes={price?.available_sizes ?? []}
              value={person.shirt_size} onChange={size => update('shirt_size', size)} />
            {guests.map((guest, index) => <fieldset key={guest.key} className="notice form-grid registration-guest-card" data-tone={index % 2 === 0 ? 'plum' : 'green'}>
              <legend>অতিথি {new Intl.NumberFormat('bn-BD').format(index + 1)}</legend>
              <Field label="অতিথির নাম" required><input required maxLength={160} placeholder="Guest name" value={guest.full_name} onChange={e => updateGuest(guest.key, 'full_name', e.target.value)} /></Field>
              <Field label="সম্পর্ক (ঐচ্ছিক)"><input maxLength={80} placeholder="Relationship" value={guest.relationship} onChange={e => updateGuest(guest.key, 'relationship', e.target.value)} /></Field>
              <ShirtChoices label="অতিথির টি-শার্টের মাপ" name={`guest-shirt-${guest.key}`} sizes={price?.available_sizes ?? []}
                value={guest.shirt_size} onChange={size => updateGuest(guest.key, 'shirt_size', size)} />
            </fieldset>)}
          </>}
          {step === 2 && <div className="registration-donations">
            {!options.contributions.length && <p>ঐচ্ছিক অনুদানের কোনো খাত এখন চালু নেই।</p>}
            {options.contributions.map(option => {
              const amount = amounts[option.id]
              const enabled = amount !== undefined
              const custom = option.fixed_amount_minor === null
              const amountId = `contribution-amount-${option.id}`
              return <div className="registration-donation" key={option.id}>
                <label className="registration-donation-toggle">
                  <input type="checkbox" checked={enabled} aria-controls={custom && enabled ? amountId : undefined}
                    onChange={e => setAmounts({ ...amounts, [option.id]: e.target.checked ? '' : undefined })} />
                  {option.label_bn === 'অনুদান' ? 'আমি অনুদান দিতে চাই' : option.label_bn}
                  {option.fixed_amount_minor !== null && ` · ${taka.format(option.fixed_amount_minor / 100)}`}
                </label>
                {custom && enabled && <div id={amountId}>
                  <Field label={`${option.label_bn} (টাকা)`} required><input type="number" inputMode="decimal" min="0.01" max="21474836.47" step="0.01" required placeholder="Amount" value={amount} onChange={e => setAmounts({ ...amounts, [option.id]: e.target.value })} /></Field>
                </div>}
              </div>
            })}
          </div>}
          {step === 3 && <>
            {feeSummary}
            <PaymentMethods methods={options.paymentMethods} selected={methodCode} onSelect={code => {
              setMethodCode(code)
              setSender('')
              setTransaction('')
              setScreenshot(undefined)
              setError('')
            }} />
            {!preview && hasPaymentMethod && <>
            <fieldset className="payment-proof" key={methodCode}>
              <legend>লেনদেনের তথ্য</legend>
              <div className="payment-sender">
                <Field label={methodCode === 'bank' ? 'প্রেরকের ব্যাংক অ্যাকাউন্ট নম্বর' : 'যে নম্বর থেকে টাকা পাঠিয়েছেন'} required>
                  <input name="payment-sender" type={methodCode === 'bank' ? 'text' : 'tel'} autoComplete="off" dir="ltr"
                    required maxLength={160} placeholder={methodCode === 'bank' ? 'Sender account number' : '01XXXXXXXXX'}
                    value={sender} onChange={e => setSender(asciiDigits(e.target.value))} />
                </Field>
              </div>
              <p className="payment-proof-hint">লেনদেন আইডি বা পেমেন্টের ছবি, যেকোনো একটি দিন। <span className="required-mark" aria-hidden="true">*</span></p>
              <div className="payment-proof-fields">
                <Field label="লেনদেন আইডি"><input maxLength={128} placeholder="Transaction ID" value={transaction} onChange={e => setTransaction(asciiDigits(e.target.value))} /></Field>
                <Field label="পেমেন্টের ছবি">
                  <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => {
                    const file = e.target.files?.[0]
                    if (file && file.size > 5 * 1024 * 1024) {
                      e.target.value = ''
                      setScreenshot(undefined)
                      setError('৫ এমবি বা তার চেয়ে ছোট পেমেন্টের ছবি দিন।')
                      return
                    }
                    setScreenshot(file)
                    setError('')
                  }} />
                  <small>{screenshot ? screenshot.name : 'সর্বোচ্চ ৫ এমবি'}</small>
                </Field>
              </div>
            </fieldset>
            <div id="registration-challenge" /></>}
          </>}
          {step !== 3 && feeSummary}
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="registration-form-actions">
            {step > 0 && <button type="button" className="registration-back" disabled={busy} onClick={() => { setError(''); setToken(''); setStep(step - 1) }}>আগের ধাপ</button>}
            <button className="button" disabled={busy} type="submit">{step < 3 ? 'পরের ধাপ' : preview ? 'পরীক্ষা শেষ করুন' : busy ? 'জমা হচ্ছে…' : 'রেজিস্ট্রেশন জমা দিন'}</button>
          </div>
        </form>}
    </div>
    </div>}
  </PublicPageFrame>
}
