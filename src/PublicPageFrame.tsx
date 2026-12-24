import type { ReactNode } from 'react'

export function PublicPageFrame({ title, intro, children, actions }: {
  title: string; intro: string; children: ReactNode; actions?: ReactNode
}) {
  return <main id="main" className="portal-page public-page">
    <header className="page-banner">
      <div className="shell page-banner-inner">
        <a className="page-crumb" href="/">প্রচ্ছদে ফিরুন</a>
        <h1>{title}</h1>
        <p>{intro}</p>
        {actions && <div className="page-banner-actions">{actions}</div>}
      </div>
      <span className="page-jubilee-mark" aria-hidden="true">২৫</span>
    </header>
    <div className="shell page-body">{children}</div>
  </main>
}

export function PublicNotice({ title, children, actions }: { title: string; children?: ReactNode; actions?: ReactNode }) {
  return <section className="notice public-notice">
    <div><h2>{title}</h2>{children}</div>
    {actions && <div className="public-notice-actions">{actions}</div>}
  </section>
}
