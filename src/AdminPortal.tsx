import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import type { AdminSession } from './AdminPayments'
import { homeFields, portalSections, souvenirChapters } from './portalSections'
import type { EditablePortalItem, PortalSection } from './portalSections'
import { asciiDigits } from './formInput'

const dhaka = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})
const publicPath: Partial<Record<PortalSection, string>> = { home: '/', inclusions: '/', announcements: '/', 'school-info': '/school-archive', headteachers: '/school-archive#headteachers', donors: '/school-archive#donors' }

export function AdminPortal({ session, initialSection = 'home', onSectionChange }: { session: AdminSession; initialSection?: PortalSection; onSectionChange: (section: PortalSection) => void }) {
  const section = initialSection
  const [editing, setEditing] = useState<EditablePortalItem | 'new'>()
  const [result, setResult] = useState<{ items: EditablePortalItem[]; hasMore: boolean }>()
  const [page, setPage] = useState(0)
  const [reload, setReload] = useState(0)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ text: string; error?: boolean }>()
  const [deleting, setDeleting] = useState<EditablePortalItem>()
  const structuredFields = section === 'donors' ? ['পিতা / স্বামী', 'ঠিকানা']
    : section === 'headteachers' ? ['শিক্ষাগত যোগ্যতা ও দায়িত্ব', 'কার্যকাল শুরু', 'কার্যকাল শেষ'] : []
  const draft = typeof editing === 'object' ? editing : undefined
  const [homeKey, setHomeKey] = useState('')

  function edit(item: EditablePortalItem | 'new') {
    setHomeKey(typeof item === 'object' ? item.content_key ?? '' : '')
    setDeleting(undefined)
    setEditing(item)
  }

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/admin/portal-content?section=' + section + '&page=' + page, {
      headers: { Authorization: 'Bearer ' + session.token }, signal: controller.signal,
    }).then(response => {
      if (!response.ok) throw new Error()
      return response.json()
    }).then(data => { if (!controller.signal.aborted) setResult({ ...data, items: data.items.filter((item: EditablePortalItem) => item.content_key !== 'deadline') }) }).catch(() => {
      if (!controller.signal.aborted) setFeedback({ text: 'তালিকা এখন পাওয়া যাচ্ছে না।', error: true })
    })
    return () => controller.abort()
  }, [section, session.token, page, reload])

  async function change(values: Record<string, unknown>, message: string) {
    setBusy(true)
    setFeedback(undefined)
    try {
      const response = await fetch('/api/admin/portal-content', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + session.token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ section, ...values }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message)
      setEditing(undefined)
      setDeleting(undefined)
      setFeedback({ text: message })
      if (values.operation === 'delete' && result?.items.length === 1 && page > 0) setPage(page - 1)
      setReload(value => value + 1)
    } catch (error) {
      setFeedback({ text: error instanceof Error ? error.message : 'পরিবর্তন সংরক্ষণ হয়নি।', error: true })
    } finally { setBusy(false) }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const starts = form.get('starts')
    void change({
      operation: 'save', id: draft?.id,
      title: form.get('title'), description: structuredFields.length
        ? structuredFields.map((_, index) => String(form.get('detail-' + index) ?? '').trim()).join('\n')
        : form.get('description') ?? '',
      image_url: form.get('image') || null, starts_at: starts ? String(starts) + ':00+06:00' : null,
      sort_order: Number(form.get('sort')), content_key: form.get('key'),
      phone: asciiDigits(String(form.get('phone') ?? '').trim()) || null, whatsapp: form.has('whatsapp'),
    }, draft?.published ? 'পরিবর্তন প্রকাশিত হয়েছে।' : 'খসড়া সংরক্ষিত হয়েছে।')
  }

  return <div className="admin-report">
    <section className="notice admin-panel">
      <label className="form-field">কনটেন্টের বিভাগ<select value={section} disabled={busy} onChange={event => onSectionChange(event.target.value as PortalSection)}>
        {Object.entries(portalSections).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      <div className="form-inline-actions">
        <button type="button" className="button" disabled={busy} onClick={() => edit('new')}>নতুন যোগ করুন</button>
        <a className="form-link" href={publicPath[section] ?? '/' + section} target="_blank" rel="noreferrer">প্রকাশিত পৃষ্ঠা দেখুন ↗</a>
        <button className="form-link" type="button" onClick={() => setReload(value => value + 1)}>তালিকা রিফ্রেশ করুন</button>
      </div>
    </section>

    {feedback && <p className={feedback.error ? 'form-error' : 'notice'} role={feedback.error ? 'alert' : 'status'}>{feedback.text}</p>}

    {editing && <form key={draft?.id ?? 'new'} className="notice admin-panel" onSubmit={save}>
      <h2>{draft ? 'কনটেন্ট সম্পাদনা' : 'নতুন খসড়া'}</h2>
      <fieldset className="admin-panel" disabled={busy}>
        {section === 'home' && <label className="form-field">হোমপেজের অংশ<select name="key" required value={homeKey} onChange={event => setHomeKey(event.target.value)}>
          <option value="">অংশ বাছুন</option>
          {Object.entries(homeFields).filter(([key]) => key !== 'deadline').map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>}
        <label className="form-field">শিরোনাম<input name="title" required maxLength={180} defaultValue={draft?.title} /></label>
        {structuredFields.length > 0 ? structuredFields.map((label, index) => <label key={label} className="form-field">{label}
          <input name={'detail-' + index} maxLength={180} defaultValue={draft?.description.split('\n')[index] ?? ''} />
        </label>) : section === 'souvenir' ? <label className="form-field">বিষয়সূচির বিভাগ
          <select name="description" required defaultValue={draft?.description ?? 'intro'}>
            {Object.entries(souvenirChapters).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label> : <label className="form-field">{section === 'school-info' ? 'তথ্য' : 'বিস্তারিত'}
          <textarea name="description" rows={section === 'school-info' ? 2 : 4} maxLength={5000} defaultValue={draft?.description} />
        </label>}
        {['gallery', 'memories', 'sponsors', 'schedule', 'announcements'].includes(section) &&
          <label className="form-field">ছবির লিংক<input type="url" name="image" placeholder="https://…" maxLength={1000} defaultValue={draft?.image_url ?? ''} required={section === 'gallery'} /></label>}
        {(['schedule', 'announcements'].includes(section) || (section === 'home' && homeKey === 'dates')) &&
          <label className="form-field">{section === 'home' ? 'দ্বিতীয় দিনের তারিখ ও সময় (বাংলাদেশ)' : 'তারিখ ও সময় (বাংলাদেশ)'}<input type="datetime-local" name="starts" defaultValue={draft?.starts_at ? dhaka.format(new Date(draft.starts_at)).replace(' ', 'T') : ''} /></label>}
        {section === 'contact' && <>
          <label className="form-field">ফোন নম্বর<input type="tel" name="phone" placeholder="01XXXXXXXXX" maxLength={11} defaultValue={draft?.phone ?? ''} /></label>
          <label><input type="checkbox" name="whatsapp" defaultChecked={draft?.whatsapp} /> হোয়াটসঅ্যাপ লিংক দেখান</label>
        </>}
        {section !== 'home' && <label className="form-field">সাজানোর ক্রম<input type="number" name="sort" min={-99999} max={99999} defaultValue={draft?.sort_order ?? 0} /></label>}
        <div className="form-inline-actions">
          <button className="button" type="submit">সংরক্ষণ করুন</button>
          <button className="form-link" type="button" onClick={() => setEditing(undefined)}>বাতিল</button>
        </div>
      </fieldset>
    </form>}

    {deleting && <section className="notice admin-panel" aria-label="মুছে ফেলা নিশ্চিত করুন">
      <p>“{deleting.title}” স্থায়ীভাবে মুছে ফেলবেন?</p>
      <div className="form-inline-actions">
        <button className="button" type="button" disabled={busy} onClick={() => void change({ operation: 'delete', id: deleting.id }, 'কনটেন্ট মুছে ফেলা হয়েছে।')}>মুছে ফেলুন</button>
        <button className="form-link" type="button" disabled={busy} onClick={() => setDeleting(undefined)}>বাতিল</button>
      </div>
    </section>}
    <section className="notice admin-panel">
      <h2>{portalSections[section]}</h2>
      {!result ? <p role="status">{feedback?.error ? 'আবার লোড করতে রিফ্রেশ করুন।' : 'তালিকা আনা হচ্ছে…'}</p> :
        result.items.length ? <ul className="admin-portal-list">
          {result.items.map(item => <li key={item.id}>
            <div><strong>{item.title}</strong>
              {item.content_key && <small>{homeFields[item.content_key]}</small>}
              {item.phone && <small>{item.phone}</small>}
            </div>
            <span className="admin-portal-status" data-published={item.published}>{item.published ? 'প্রকাশিত' : 'খসড়া'}</span>
            <div className="form-inline-actions">
              <button className="form-link" type="button" disabled={busy} onClick={() => edit(item)}>সম্পাদনা</button>
              <button className="form-link" type="button" disabled={busy} onClick={() => void change({
                operation: 'publish', id: item.id, published: !item.published,
              }, item.published ? 'প্রকাশ বন্ধ হয়েছে।' : 'কনটেন্ট প্রকাশিত হয়েছে।')}>{item.published ? 'প্রকাশ বন্ধ করুন' : 'অনুমোদন ও প্রকাশ'}</button>
              <button className="form-link admin-portal-delete" type="button" disabled={busy} onClick={() => { setEditing(undefined); setDeleting(item) }}>মুছুন</button>
            </div>
          </li>)}
        </ul> : <p>এই বিভাগে কোনো কনটেন্ট নেই।</p>}
      {(page > 0 || result?.hasMore) && <div className="form-inline-actions">
        <button type="button" className="form-link" disabled={page === 0 || busy} onClick={() => { setResult(undefined); setPage(page - 1) }}>আগের পৃষ্ঠা</button>
        <button type="button" className="form-link" disabled={!result?.hasMore || busy} onClick={() => { setResult(undefined); setPage(page + 1) }}>পরের পৃষ্ঠা</button>
      </div>}
    </section>
  </div>
}
