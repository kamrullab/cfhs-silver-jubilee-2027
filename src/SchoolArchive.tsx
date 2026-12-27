import { usePortal } from './PortalContent'
import type { PortalItem } from './portalSections'
import { PublicPageFrame } from './PublicPageFrame'
import './schoolArchive.css'

const number = new Intl.NumberFormat('bn-BD', { useGrouping: false })

export function SchoolArchive() {
  const facts = usePortal<PortalItem>('school-info')
  const teachers = usePortal<PortalItem>('headteachers')
  const donors = usePortal<PortalItem>('donors')

  return <PublicPageFrame title="বিদ্যালয়ের আর্কাইভ" intro="চর ফকিরা উচ্চ বিদ্যালয়, কোম্পানীগঞ্জ, নোয়াখালী" tone="gold">
    <div className="school-archive">
      {(facts.unavailable || teachers.unavailable || donors.unavailable) && <p role="status">আর্কাইভের কিছু তথ্য এখন পাওয়া যাচ্ছে না।</p>}
      <dl className="school-archive-facts">
        {facts.data?.items.map(item => <div key={item.id}><dt>{item.title}</dt><dd>{item.description}</dd></div>)}
      </dl>
      <nav className="school-archive-links" aria-label="আর্কাইভের বিভাগ">
        <a href="#headteachers">প্রধান শিক্ষকবৃন্দ</a>
        <a href="#donors">আজীবন দাতা সদস্য</a>
        <a href="/souvenir">স্মরণিকার খসড়া</a>
      </nav>
      <section id="headteachers" className="notice school-archive-section">
        <h2>প্রধান শিক্ষকবৃন্দ ও তাঁদের কার্যকাল</h2>
        <ul className="school-teachers">
          {teachers.data?.items.map(item => {
            const [qualification, start, end] = item.description.split('\n')
            return <li key={item.id}>
              <div><strong>{item.title}</strong><span>{qualification}</span></div>
              {start && <p>{start} থেকে {end || 'শেষ তারিখ উল্লেখ নেই'}</p>}
            </li>
          })}
        </ul>
      </section>
      <div className="school-archive-grid">
        <section id="donors" className="notice school-archive-section">
          <h2>আজীবন দাতা সদস্য</h2>
          {donors.data && <p>{number.format(donors.data.items.length)} জন দাতা সদস্যের নাম।</p>}
          <table className="school-donors">
            <caption className="sr-only">আজীবন দাতা সদস্যদের নাম ও পরিচয়</caption>
            <thead><tr><th scope="col">ক্রম</th><th scope="col">নাম</th><th scope="col">পিতা / স্বামী</th><th scope="col">ঠিকানা</th></tr></thead>
            <tbody>{donors.data?.items.map((item, index) => {
              const [guardian, address] = item.description.split('\n')
              return <tr key={item.id}>
              <td>{number.format(index + 1)}</td>
              <th scope="row">{item.title}</th>
              <td>{guardian || 'উল্লেখ নেই'}</td>
              <td>{address || 'উল্লেখ নেই'}</td>
            </tr>})}</tbody>
          </table>
        </section>

      </div>
    </div>
  </PublicPageFrame>
}
