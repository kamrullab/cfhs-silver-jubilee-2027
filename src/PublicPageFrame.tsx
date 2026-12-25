import type { ReactNode } from 'react'

export type PublicPageTone = 'green' | 'gold' | 'blue'

export function PublicPageFrame({ title, intro, children, actions, registration = false, tone = 'green' }: {
  title: string; intro: string; children: ReactNode; actions?: ReactNode; registration?: boolean; tone?: PublicPageTone
}) {
  return <main id="main" data-tone={tone} className={registration ? 'portal-page public-page registration-page' : 'portal-page public-page'}>
    <header className="page-banner">
      <div className="shell page-banner-inner">
        <div className="page-banner-copy">
          <h1>{title}</h1>
          <p>{intro}</p>
        </div>
        {registration && <img className="registration-emblem" src="/jubilee-logo.png" alt="" width={400} height={400} />}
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
