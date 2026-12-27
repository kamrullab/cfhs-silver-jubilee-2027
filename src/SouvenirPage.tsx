import { usePortal } from './PortalContent'
import { souvenirChapters } from './portalSections'
import type { PortalItem } from './portalSections'
import { PublicPageFrame } from './PublicPageFrame'
import './souvenir.css'

export function SouvenirPage() {
  const { data, unavailable } = usePortal<PortalItem>('souvenir')
  return <PublicPageFrame title="রজতজয়ন্তীর স্মরণিকা" intro="চর ফকিরা উচ্চ বিদ্যালয়ের রজতজয়ন্তী ২০২৭ উপলক্ষে প্রকাশনার প্রস্তাবিত বিষয়সূচি।" tone="gold">
    <section className="souvenir-contents" aria-labelledby="souvenir-heading">
      <header className="souvenir-heading">
        <img src="/jubilee-logo.png" width="400" height="400" alt="" />
        <h2 id="souvenir-heading">স্মরণিকার বিষয়সূচি</h2>
      </header>
      <div className="souvenir-chapters">
        {unavailable && <p role="status">বিষয়সূচি এখন পাওয়া যাচ্ছে না।</p>}
        {Object.entries(souvenirChapters).map(([key, title]) => {
          const topics = data?.items.filter(item => item.description === key) ?? []
          return topics.length > 0 && <section key={key}>
          <h3>{title}</h3>
          <ul>{topics.map(topic => <li key={topic.id}>{topic.title}</li>)}</ul>
        </section>})}
      </div>
    </section>
  </PublicPageFrame>
}
