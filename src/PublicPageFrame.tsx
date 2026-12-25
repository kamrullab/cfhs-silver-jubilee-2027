import type { ReactNode } from 'react'

export type PublicPageTone = 'green' | 'gold' | 'blue'

export function PublicPageFrame({ title, intro, children, actions, centered = false, tone = 'green' }: {
  title: string; intro: string; children: ReactNode; actions?: ReactNode; centered?: boolean; tone?: PublicPageTone
}) {
  return <main id="main" data-tone={tone} className={centered ? 'portal-page public-page registration-page' : 'portal-page public-page'}>
    <header className="page-banner">
      <div className="shell page-banner-inner">
        {centered && <div className="registration-emblem"><img src="/jubilee-logo.png" alt="" width={400} height={400} /></div>}
        <h1>{title}</h1>
        <p>{intro}</p>
        {actions && <div className="page-banner-actions">{actions}</div>}
      </div>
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
