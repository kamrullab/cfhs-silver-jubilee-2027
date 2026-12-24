import { useState } from 'react'
import { publicLinks } from './PortalPages'

export function SiteHeader({ path, school }: { path: string; school: string }) {
  const [expanded, setExpanded] = useState(false)
  return <header className="site-header">
    <div className="shell">
      <div className="header-row">
        <a className="brand brand-lockup" href="/">
          <span className="brand-mark" aria-hidden="true">২৫</span>
          <span>{school}<small>রজতজয়ন্তী উদযাপন ২০২৭</small></span>
        </a>
        <div className="header-controls">
          <a className="header-action" href="/registration" aria-current={path === '/registration' ? 'page' : undefined}>নিবন্ধন করুন</a>
          <button className="menu-toggle" type="button" aria-expanded={expanded} aria-controls="site-navigation"
            onClick={() => setExpanded(value => !value)}>{expanded ? 'মেনু বন্ধ' : 'মেনু'}</button>
        </div>
      </div>
      <nav id="site-navigation" className="site-nav" data-expanded={expanded} aria-label="প্রধান নেভিগেশন"
        onKeyDown={event => {
          if (event.key !== 'Escape' || !expanded) return
          setExpanded(false)
          document.querySelector<HTMLButtonElement>('.menu-toggle')?.focus()
        }}>
        {[['/', 'প্রচ্ছদ'], ...publicLinks, ['/my-registration', 'আমার নিবন্ধন']].map(([href, label]) =>
          <a key={href} href={href} aria-current={path === href ? 'page' : undefined}>{label}</a>)}
      </nav>
    </div>
  </header>
}
