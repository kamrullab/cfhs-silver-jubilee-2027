const headerLinks = [
  ['/about', 'ইভেন্ট সম্পর্কে'],
  ['/contact', 'যোগাযোগ'],
  ['/my-registration', 'আমার রেজিস্ট্রেশন'],
] as const

export function SiteHeader({ path, school }: { path: string; school: string }) {
  return <header className="site-header">
    <div className="shell compact-header">
      <a className="brand brand-lockup" href="/">
        <img className="jubilee-brand-logo" src="/jubilee-logo.png" width={400} height={400} alt="" />
        <span>{school}<small>রজতজয়ন্তী উদযাপন ২০২৭</small></span>
      </a>
      <nav className="compact-nav" aria-label="প্রধান নেভিগেশন">
        {headerLinks.map(([href, label]) =>
          <a key={href} href={href} aria-current={path === href ? 'page' : undefined}>{label}</a>)}
      </nav>
      <a className="header-action" href="/registration" aria-current={path === '/registration' ? 'page' : undefined}>রেজিস্ট্রেশন করুন</a>
    </div>
  </header>
}
