const headerLinks = [
  ['/about', 'আয়োজন সম্পর্কে'],
  ['/contact', 'যোগাযোগ'],
  ['/my-registration', 'আমার নিবন্ধন'],
] as const

export function SiteHeader({ path, school }: { path: string; school: string }) {
  return <header className="site-header">
    <div className="shell compact-header">
      <a className="brand brand-lockup" href="/">
        <span className="brand-mark" aria-hidden="true">২৫</span>
        <span>{school}<small>রজতজয়ন্তী উদযাপন ২০২৭</small></span>
      </a>
      <nav className="compact-nav" aria-label="প্রধান নেভিগেশন">
        {headerLinks.map(([href, label]) =>
          <a key={href} href={href} aria-current={path === href ? 'page' : undefined}>{label}</a>)}
      </nav>
      <a className="header-action" href="/registration" aria-current={path === '/registration' ? 'page' : undefined}>নিবন্ধন করুন</a>
    </div>
  </header>
}
