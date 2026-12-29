import { formatRegistrationDeadline } from './registrationDeadline'
import { registrationStatus } from './registrationWindow'
import { useEffect, useRef, useState } from 'react'
import { PublicNotice } from './PublicPageFrame'
import { publicPreview, publicPreviewData } from './publicPreview'
import { asciiDigits } from './formInput'

import type { PortalItem as Item } from './portalSections'
import { useDeadlinePassed } from './registrationDeadline'
import { registrationCategories } from './JubileeDetails'
type Batch = { year: number; registrations: number; guests: number }
type Settings = { event_at: string | null; registration_open: boolean; registration_closes_at?: string | null; registration_opens_at?: string | null; registration_enabled?: boolean }
const bn = new Intl.NumberFormat('bn-BD', { useGrouping: false })
const clock = new Intl.DateTimeFormat('bn-BD', { dateStyle: 'full', timeStyle: 'short', timeZone: 'Asia/Dhaka' })

type PortalData<T> = {
  settings: Settings | null
  items: T[]
  pricing?: { category: string; registration_fee_minor: number }[]
  state?: 'setup_pending'
}

export function usePortal<T>(section: string) {
  const [data, setData] = useState<PortalData<T> | undefined>(() =>
    publicPreview ? publicPreviewData(section) as unknown as { settings: Settings; items: T[] } : undefined)
  const [unavailable, setUnavailable] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (publicPreview) return
    const controller = new AbortController()
    let pending = false
    const refresh = async () => {
      if (pending || document.hidden) return
      pending = true
      try {
        const response = await fetch('/api/portal?section=' + encodeURIComponent(section), {
          signal: controller.signal, cache: 'no-store',
        })
        if (!response.ok) throw new Error()
        const value = await response.json() as PortalData<T>
        if (!controller.signal.aborted) { setData(value); setUnavailable(false) }
      } catch {
        if (!controller.signal.aborted) setUnavailable(true)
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
  }, [section, attempt])
  return { data, unavailable, retry: () => { setUnavailable(false); setAttempt(value => value + 1) } }
}

const taka = new Intl.NumberFormat('bn-BD', { maximumFractionDigits: 2 })

export function useHomeContent() {
  const { data, unavailable, retry } = usePortal<Item>('home')
  const fields = Object.fromEntries((data?.items ?? []).filter(item => item.content_key)
    .map(item => [item.content_key, item]))
  const fees = data?.pricing?.map(({ category, registration_fee_minor }): [string, string] => [
    registrationCategories[category] ?? category, taka.format(registration_fee_minor / 100) + ' টাকা',
  ])
  const deadline = data?.settings?.registration_closes_at
  const deadlinePassed = useDeadlinePassed(deadline)
  const settings = data?.settings
  const opensAt = settings?.registration_opens_at
  useDeadlinePassed(opensAt)
  const status = settings ? registrationStatus({
    ...settings, registration_open: settings.registration_enabled ?? settings.registration_open,
  }) : undefined
  return { fields, fees, eventAt: settings?.event_at, open: status === undefined ? undefined : status === 'open',
    deadline, deadlinePassed, opensAt, status, unavailable, retry }
}

export function useInclusions() {
  const { data } = usePortal<Item>('inclusions')
  return data?.items.map(item => item.title)
}

function FeedState({ unavailable, ready, empty, retry }: {
  unavailable: boolean; ready: boolean; empty: string; retry: () => void
}) {
  if (!unavailable && !ready) return <p className="sr-only" role="status">তথ্য লোড হচ্ছে…</p>
  return <PublicNotice title={unavailable ? 'তথ্য এখন পাওয়া যাচ্ছে না' : empty}
    actions={unavailable && <button className="form-link" type="button" onClick={retry}>আবার চেষ্টা করুন</button>}>
    {unavailable && <p>এই বিভাগের তথ্য দেখতে আবার চেষ্টা করুন।</p>}
  </PublicNotice>
}

function Gallery({ items }: { items: Item[] }) {
  const [selected, setSelected] = useState<Item>()
  const dialog = useRef<HTMLDialogElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (selected && !dialog.current?.open) dialog.current?.showModal()
  }, [selected])
  return <>
    <div className="portal-grid gallery-grid">{items.map(item => item.image_url
      ? <button className="gallery-tile" key={item.id} type="button" onClick={event => {
        opener.current = event.currentTarget; setSelected(item)
      }}>
        <img src={item.image_url} alt="" loading="lazy" referrerPolicy="no-referrer" />
        <span>{item.title}</span>
      </button>
      : <article className="notice" key={item.id}><h2>{item.title}</h2><p>{item.description}</p></article>)}</div>
    <dialog className="gallery-dialog" ref={dialog} aria-label={selected?.title ?? 'গ্যালারির ছবি'}
      onClose={() => { setSelected(undefined); opener.current?.focus() }}>
      {selected?.image_url && <>
        <div className="gallery-dialog-bar"><strong>{selected.title}</strong>
          <button type="button" className="form-link" onClick={() => dialog.current?.close()}>বন্ধ করুন</button>
        </div>
        <img src={selected.image_url} alt={selected.title} referrerPolicy="no-referrer" />
        {selected.description && <p>{selected.description}</p>}
      </>}
    </dialog>
  </>
}

export function EventClock({ eventAt, countdownLabel }: { eventAt: string; countdownLabel?: string }) {
  const [now, setNow] = useState(Date.now)
  const event = Date.parse(eventAt)
  useEffect(() => {
    if (!Number.isFinite(event) || event <= Date.now()) return
    const timer = window.setInterval(() => {
      const time = Date.now()
      setNow(time)
      if (time >= event) window.clearInterval(timer)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [event])
  const seconds = Math.max(0, Math.ceil((event - now) / 1000))
  if (!Number.isFinite(event) || (countdownLabel && seconds === 0)) return null
  return <aside className="event-clock" aria-label={countdownLabel ?? 'অনুষ্ঠানের তারিখ'}>
    <strong>{countdownLabel ?? clock.format(event)}</strong>
    {seconds > 0 && <div className="clock-grid" role="timer" aria-live="off">
      {[[Math.floor(seconds / 86400), 'দিন'], [Math.floor(seconds / 3600) % 24, 'ঘণ্টা'],
        [Math.floor(seconds / 60) % 60, 'মিনিট'], [seconds % 60, 'সেকেন্ড']].map(([value, label]) =>
        <div key={label}><b>{bn.format(Number(value))}</b><span>{label}</span></div>)}
    </div>}
  </aside>
}

export function RegistrationCountdown({ status, deadline, opensAt }: Pick<ReturnType<typeof useHomeContent>, 'status' | 'deadline' | 'opensAt'>) {
  const target = status === 'open' ? deadline : status === 'scheduled' ? opensAt : null
  if (!target) return null
  return <div className={status === 'open' ? 'registration-deadline-alert' : 'registration-opening-clock'}>
    <EventClock eventAt={target} countdownLabel={status === 'open' ? 'রেজিস্ট্রেশন শেষ হতে বাকি' : 'রেজিস্ট্রেশন শুরু হতে বাকি'} />
    {status === 'open' && <p className="registration-deadline-caption"><span>শেষ সময়</span> <time dateTime={target}>{formatRegistrationDeadline(target)}</time></p>}
  </div>
}

export function ContentFeed({ section, empty, limit, heading, hideWhenEmpty }: {
  section: string; empty: string; limit?: number; heading?: string; hideWhenEmpty?: boolean
}) {
  const { data, unavailable, retry } = usePortal<Item>(section)
  const items = data?.items.filter(item => section !== 'contact' || !item.phone).slice(0, limit)
  if (!items?.length) return hideWhenEmpty ? null : <FeedState unavailable={unavailable} ready={Boolean(data)} empty={empty} retry={retry} />
  const feed = section === 'gallery' ? <Gallery items={items} /> : <div className={`portal-grid content-grid feed-${section}`}>
    {items.map(item => <article className="notice content-card" key={item.id}>
      {item.image_url && <a href={item.image_url} target="_blank" rel="noreferrer">
        <img src={item.image_url} alt={`${item.title}। পূর্ণ ছবি দেখুন`} loading="lazy" referrerPolicy="no-referrer" />
      </a>}
      <div><h2>{item.title}</h2>
        {item.starts_at && <time dateTime={item.starts_at}>{clock.format(new Date(item.starts_at))}</time>}
        <p className="whitespace-pre-wrap">{item.description}</p>
      </div>
    </article>)}
  </div>
  return heading ? <section className="shell home-links"><h2>{heading}</h2>{feed}</section> : feed
}

export function BatchSummary({ limit, heading, hideWhenEmpty }: { limit?: number; heading?: string; hideWhenEmpty?: boolean }) {
  const { data, unavailable, retry } = usePortal<Batch>('batches')
  const [query, setQuery] = useState('')
  const [order, setOrder] = useState('year')
  const rows = data?.items
  if (!rows?.length) return hideWhenEmpty ? null :
    <FeedState unavailable={unavailable} ready={Boolean(data)} empty="ব্যাচের পরিসংখ্যান এখনো প্রকাশিত হয়নি" retry={retry} />
  const registrations = rows.reduce((sum, row) => sum + row.registrations, 0)
  const guests = rows.reduce((sum, row) => sum + row.guests, 0)
  const max = Math.max(1, ...rows.map(row => row.registrations))
  const digits = asciiDigits(query.trim())
  const visible = rows.filter(row => String(row.year).includes(digits)).sort((a, b) =>
    order === 'participation' ? b.registrations - a.registrations || b.year - a.year : b.year - a.year)
  const summary = <div className="batch-summary">
    <dl className="portal-grid">{[[rows.length, 'ব্যাচ'], [registrations, 'রেজিস্ট্রেশন'], [guests, 'অতিরিক্ত অতিথি']].map(([value, label]) =>
      <div className="notice stat" key={label}><dt>{label}</dt><dd>{bn.format(Number(value))}</dd></div>)}</dl>
    {limit === undefined && <div className="public-filters">
      <label className="form-field">পাসের সাল সার্চ করুন<input type="search" value={query} onChange={event => setQuery(asciiDigits(event.target.value))}
        placeholder="e.g. 2010" inputMode="numeric" maxLength={4} /></label>
      <label className="form-field">সাজানোর ক্রম<select value={order} onChange={event => setOrder(event.target.value)}>
        <option value="year">Passing year</option><option value="participation">Most registrations</option>
      </select></label>
    </div>}
    <div className="notice admin-table-scroll"><table className="admin-table public-batch-table">
      <caption className="sr-only">ব্যাচ অনুযায়ী রেজিস্ট্রেশন</caption>
      <thead><tr><th scope="col">ব্যাচ</th><th scope="col">রেজিস্ট্রেশন</th><th scope="col">অতিথি</th></tr></thead>
      <tbody>{visible.length ? visible.slice(0, limit).map(row => <tr key={row.year}><th scope="row">{bn.format(row.year)}</th>
        <td>{bn.format(row.registrations)} <meter min={0} max={max} value={row.registrations} aria-label="রেজিস্ট্রেশন" /></td>
        <td>{bn.format(row.guests)}</td></tr>) : <tr><td colSpan={3}>এই সালে কোনো ব্যাচ পাওয়া যায়নি।</td></tr>}</tbody>
    </table></div>
  </div>
  return heading ? <section className="shell home-links"><h2>{heading}</h2>{summary}</section> : summary
}

export function PortalContacts({ home = false }: { home?: boolean }) {
  const { data, unavailable, retry } = usePortal<Item>('contact')
  const contacts = (data?.items ?? []).filter(item => item.phone)
  if (!contacts.length) {
    if (home || data?.items.length) return null
    return <FeedState unavailable={unavailable} ready={Boolean(data)} empty="কমিটির যোগাযোগের তথ্য এখনো প্রকাশিত হয়নি" retry={retry} />
  }
  return <section className={home ? 'shell home-links contact-directory' : 'contact-directory'} aria-label="আয়োজন কমিটির সঙ্গে যোগাযোগ">
    {home && <h2>আয়োজন কমিটির সঙ্গে যোগাযোগ</h2>}
    <div className="contact-cards">
      {contacts.map(({ id, title, phone, whatsapp }) => {
        const international = '880' + phone!.slice(1)
        return <article className="contact-card" key={id} aria-label={title}>
          <a className="contact-number" href={'tel:+' + international}>
            <span aria-hidden="true">☎</span><bdi dir="ltr">{phone}</bdi>
          </a>
          <div className="contact-actions">
            <a href={'tel:+' + international}>ফোন করুন</a>
            {whatsapp && <a href={'https://wa.me/' + international}>WhatsApp</a>}
          </div>
        </article>
      })}
    </div>
  </section>
}
