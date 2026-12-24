import { useEffect, useState } from 'react'

type Item = { id: number; title: string; description: string; image_url: string | null; starts_at: string | null }
type Batch = { year: number; registrations: number; guests: number }
type Settings = { event_at: string | null; registration_open: boolean }
const bn = new Intl.NumberFormat('bn-BD', { useGrouping: false })
const clock = new Intl.DateTimeFormat('bn-BD', { dateStyle: 'full', timeStyle: 'short', timeZone: 'Asia/Dhaka' })

export function usePortal<T>(section: string) {
  const [data, setData] = useState<{ settings: Settings | null; items: T[] }>()
  const [unavailable, setUnavailable] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    fetch(`/api/portal?section=${encodeURIComponent(section)}`, { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error()
        return response.json()
      })
      .then(value => setData(value))
      .catch(() => { if (!controller.signal.aborted) setUnavailable(true) })
    return () => controller.abort()
  }, [section])
  return { data, unavailable }
}

export function EventClock({ settings }: { settings?: Settings | null }) {
  const [now, setNow] = useState(Date.now)
  const event = settings?.event_at ? Date.parse(settings.event_at) : NaN
  useEffect(() => {
    if (!Number.isFinite(event)) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [event])
  const seconds = Math.max(0, Math.floor((event - now) / 1000))
  return <aside className="event-clock" aria-label="অনুষ্ঠানের তারিখ">
    <strong>{Number.isFinite(event) ? clock.format(event) : 'অনুষ্ঠানের তারিখ ঘোষণা করা হবে'}</strong>
    {seconds > 0 && <div className="clock-grid">
      {[[Math.floor(seconds / 86400), 'দিন'], [Math.floor(seconds / 3600) % 24, 'ঘণ্টা'],
        [Math.floor(seconds / 60) % 60, 'মিনিট'], [seconds % 60, 'সেকেন্ড']].map(([value, label]) =>
        <div key={label}><b>{bn.format(Number(value))}</b><span>{label}</span></div>)}
    </div>}
  </aside>
}

export function ContentFeed({ section, empty, limit, heading, hideWhenEmpty }: {
  section: string; empty: string; limit?: number; heading?: string; hideWhenEmpty?: boolean
}) {
  const { data, unavailable } = usePortal<Item>(section)
  const items = data?.items.slice(0, limit)
  if (!items?.length) return hideWhenEmpty ? null : <p className="portal-empty" role="status">
    {unavailable ? 'এই বিভাগের তথ্য এখন পাওয়া যাচ্ছে না। পরে আবার দেখুন।' : data ? empty : 'তথ্য লোড হচ্ছে…'}
  </p>
  const feed = <div className="portal-grid content-grid">
    {items.map(item => <article className="notice content-card" key={item.id}>
      {item.image_url && <a href={item.image_url} target="_blank" rel="noreferrer">
        <img src={item.image_url} alt={`${item.title} — পূর্ণ ছবি দেখুন`} loading="lazy" referrerPolicy="no-referrer" />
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
  const { data, unavailable } = usePortal<Batch>('batches')
  const rows = data?.items
  if (!rows?.length) return hideWhenEmpty ? null : <p className="portal-empty" role="status">
    {unavailable ? 'ব্যাচের তথ্য এখন পাওয়া যাচ্ছে না।' : data ? 'ব্যাচের পরিসংখ্যান এখনো প্রকাশিত হয়নি।' : 'ব্যাচের তথ্য লোড হচ্ছে…'}
  </p>
  const registrations = rows.reduce((sum, row) => sum + row.registrations, 0)
  const guests = rows.reduce((sum, row) => sum + row.guests, 0)
  const max = Math.max(1, ...rows.map(row => row.registrations))
  const summary = <div className="batch-summary">
    <dl className="portal-grid">{[[rows.length, 'ব্যাচ'], [registrations, 'নিবন্ধন'], [guests, 'অতিরিক্ত অতিথি']].map(([value, label]) =>
      <div className="notice stat" key={label}><dt>{label}</dt><dd>{bn.format(Number(value))}</dd></div>)}</dl>
    <div className="notice admin-table-scroll"><table className="admin-table">
      <caption className="sr-only">ব্যাচ অনুযায়ী নিবন্ধন</caption>
      <thead><tr><th scope="col">ব্যাচ</th><th scope="col">নিবন্ধন</th><th scope="col">অতিথি</th></tr></thead>
      <tbody>{rows.slice(0, limit).map(row => <tr key={row.year}><th scope="row">{bn.format(row.year)}</th>
        <td>{bn.format(row.registrations)} <meter min={0} max={max} value={row.registrations} aria-label="নিবন্ধন" /></td>
        <td>{bn.format(row.guests)}</td></tr>)}</tbody>
    </table></div>
  </div>
  return heading ? <section className="shell home-links"><h2>{heading}</h2>{summary}</section> : summary
}
