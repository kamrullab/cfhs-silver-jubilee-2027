import { EventClock, useHomeContent, useInclusions, usePortal } from './PortalContent'
import { PublicPageFrame } from './PublicPageFrame'
import { JubileeInclusions } from './JubileeDetails'
import './schedule.css'

type Session = { id: number; title: string; description: string; starts_at: string | null; image_url: string | null }
const dhaka = { timeZone: 'Asia/Dhaka' }
const dateLabel = new Intl.DateTimeFormat('bn-BD', { ...dhaka, dateStyle: 'full' })
const timeLabel = new Intl.DateTimeFormat('bn-BD', { ...dhaka, timeStyle: 'short' })
const dateKey = new Intl.DateTimeFormat('sv-SE', dhaka)
const eventDate = (date: string) => new Date(`${date}T00:00:00+06:00`)

export function SchedulePage() {
  const { data, unavailable, retry } = usePortal<Session>('schedule')
  const { fields, eventAt } = useHomeContent()
  const inclusions = useInclusions()
  const sessions = (data?.items ?? []).map(item => {
    const instant = item.starts_at ? new Date(item.starts_at) : null
    const time = instant && Number.isFinite(instant.getTime()) ? instant : null
    return { ...item, time, day: time ? dateKey.format(time) : null }
  }).sort((a, b) => (a.time?.getTime() ?? Number.MAX_SAFE_INTEGER) - (b.time?.getTime() ?? Number.MAX_SAFE_INTEGER))
  const days = [...new Set([
    ...[eventAt, fields.dates?.starts_at].flatMap(value => value ? [dateKey.format(new Date(value))] : []),
    ...sessions.flatMap(item => item.day ? [item.day] : []),
  ])].sort()
  const groups = [
    ...days.map(day => ({ id: day, title: dateLabel.format(eventDate(day)), items: sessions.filter(item => item.day === day) })),
    { id: 'other', title: 'সময় ঘোষণা হবে', items: sessions.filter(item => !item.day) },
  ]

  return <PublicPageFrame title="অনুষ্ঠানের সময়সূচি" intro="চর ফকিরা উচ্চ বিদ্যালয় রজতজয়ন্তী ২০২৭" tone="gold">
    <div className="schedule-layout">
      <div className="schedule-main">
        <section className="schedule-date-card" aria-label="অনুষ্ঠানের দিন">
          <div className="schedule-date-heading">
            <div><h2>{fields.dates?.title ?? "অনুষ্ঠানের দিন"}</h2><p>{fields.venue?.title}</p></div>
            <img src="/jubilee-logo.png" alt="" width={400} height={400} />
          </div>
          <div className="schedule-days">
            {days.map(day => <div key={day}>
              <time dateTime={day}>{dateLabel.format(eventDate(day))}</time>
            </div>)}
          </div>
        </section>
        <section className="notice schedule-agenda" aria-labelledby="schedule-agenda-title">
          <h2 id="schedule-agenda-title">অনুষ্ঠানের পর্বসমূহ</h2>
          <p className="schedule-time-zone">সব সময় বাংলাদেশ সময় অনুযায়ী</p>
          {unavailable ? <div className="schedule-empty">
            <p>সময়সূচি এখন পাওয়া যাচ্ছে না।</p>
            <button className="form-link" type="button" onClick={retry}>আবার চেষ্টা করুন</button>
          </div> : !data ? <p className="sr-only" role="status">সময়সূচি আনা হচ্ছে…</p> : sessions.length === 0 ?
            <p className="schedule-empty">পর্বগুলোর সময় আয়োজকেরা প্রকাশ করলে এখানে দেখা যাবে।</p> :
            groups.filter(group => group.items.length).map(group => <section key={group.id} className="schedule-day-agenda">
              <h3>{group.title}</h3>
              <ol className="schedule-sessions">
                {group.items.map(item => <li key={item.id}>
                  <div className="schedule-session-time">
                    {item.time ? <time dateTime={item.time.toISOString()}>
                      {group.id === 'other' && <span>{dateLabel.format(item.time)}<br /></span>}{timeLabel.format(item.time)}
                    </time> : 'সময় ঘোষণা হবে'}
                  </div>
                  <div>
                    <h4>{item.title}</h4>
                    {item.description && <p className="whitespace-pre-wrap">{item.description}</p>}
                    {item.image_url && <a className="form-link" href={item.image_url} target="_blank" rel="noreferrer">পর্বের ছবি দেখুন</a>}
                  </div>
                </li>)}
              </ol>
            </section>)}
        </section>
      </div>
      <aside className="schedule-sidebar" aria-label="অংশগ্রহণের তথ্য">
        <div className="notice schedule-countdown">
          {eventAt && <EventClock eventAt={eventAt} countdownLabel="অনুষ্ঠান শুরু হতে বাকি" />}
          <p>অনুষ্ঠানের বিস্তারিত জানতে <a className="form-link" href="/contact">আয়োজকদের সঙ্গে যোগাযোগ করুন</a>।</p>
        </div>
        <JubileeInclusions items={inclusions ?? []} />
        <a className="button schedule-register" href="/registration">রেজিস্ট্রেশন করুন <span aria-hidden="true">→</span></a>
      </aside>
    </div>
  </PublicPageFrame>
}
