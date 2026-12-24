import { BatchSummary, ContentFeed } from './PortalContent'

export const publicLinks = [
  ['/about', 'আয়োজন সম্পর্কে'],
  ['/schedule', 'সময়সূচি'],
  ['/batches', 'ব্যাচ'],
  ['/gallery', 'গ্যালারি'],
  ['/memories', 'স্মৃতিচারণ'],
  ['/sponsors', 'স্পন্সর ও অনুদান'],
  ['/guestbook', 'শুভেচ্ছাবার্তা'],
  ['/contact', 'যোগাযোগ'],
] as const

const pages: Record<string, { title: string; intro: string; sections: [string, string][] }> = {
  '/about': {
    title: 'রজতজয়ন্তী সম্পর্কে',
    intro: '২৫ বছরের স্মৃতি, একসাথে আগামীর পথে।',
    sections: [
      ['আমাদের আয়োজন', 'চর ফকিরা উচ্চ বিদ্যালয়ের প্রাক্তন ও বর্তমান শিক্ষার্থী, শিক্ষক এবং শুভানুধ্যায়ীদের একত্র করবে এই রজতজয়ন্তী।'],
      ['কে নিবন্ধন করতে পারবেন?', 'প্রাক্তন ও বর্তমান শিক্ষার্থী, শিক্ষক, প্রাক্তন শিক্ষক, অতিথি ও শুভানুধ্যায়ীরা নিবন্ধন করতে পারবেন।'],
    ],
  },
  '/schedule': {
    title: 'অনুষ্ঠানের সময়সূচি',
    intro: 'অনুষ্ঠানের তারিখ ও পর্বগুলোর সময় এখানে প্রকাশ করা হবে।',
    sections: [['সময়সূচি প্রকাশের অপেক্ষায়', 'আয়োজকেরা চূড়ান্ত সময়সূচি ঘোষণা করলে আবার এখানে দেখুন।']],
  },
  '/batches': {
    title: 'ব্যাচভিত্তিক নিবন্ধন',
    intro: 'ব্যাচ অনুযায়ী নিবন্ধন, অংশগ্রহণ ও অতিথির হিসাব।',
    sections: [['পরিসংখ্যান এখনো প্রকাশিত হয়নি', 'ব্যাচের তথ্য প্রকাশ হলে এখান থেকে ব্যাচভিত্তিক নিবন্ধন দেখা যাবে।']],
  },
  '/gallery': {
    title: 'স্মৃতির গ্যালারি',
    intro: 'বিদ্যালয়, সহপাঠী ও পুনর্মিলনের ছবি।',
    sections: [['এখনো কোনো ছবি প্রকাশিত হয়নি', 'আয়োজকদের অনুমোদনের পর ছবি এখানে প্রকাশ করা হবে।']],
  },
  '/memories': {
    title: '২৫ বছরের স্মৃতিচারণ',
    intro: 'শ্রেণিকক্ষ, খেলার মাঠ আর প্রিয় মুখগুলোর স্মৃতি।',
    sections: [
      ['বিদ্যালয়ের পথচলা', 'বিদ্যালয়ের ইতিহাস ও পুরোনো দিনের ঘটনাগুলো যাচাই করে এখানে প্রকাশ করা হবে।'],
      ['শিক্ষক ও সহপাঠীদের স্মরণে', 'শ্রদ্ধাঞ্জলি ও প্রাক্তন শিক্ষার্থীদের স্মৃতিচারণ প্রকাশের জন্য এই অংশটি রাখা হয়েছে।'],
    ],
  },
  '/sponsors': {
    title: 'স্পন্সর ও অনুদান',
    intro: 'যাঁদের সহযোগিতায় রজতজয়ন্তীর আয়োজন এগিয়ে যাবে।',
    sections: [['সহযোগিতার তথ্য প্রকাশের অপেক্ষায়', 'স্পন্সর, অনুদান ও সহযোগিতার অনুমোদিত নির্দেশনা এখানে জানানো হবে।']],
  },
  '/guestbook': {
    title: 'শুভেচ্ছাবার্তা',
    intro: 'বিদ্যালয়ের জন্য প্রাক্তন শিক্ষার্থী, শিক্ষক ও শুভানুধ্যায়ীদের শুভেচ্ছা।',
    sections: [['শুভেচ্ছা জমা এখনো চালু হয়নি', 'প্রকাশের আগে আয়োজকেরা প্রতিটি বার্তা পর্যালোচনা করবেন।']],
  },
  '/contact': {
    title: 'যোগাযোগ',
    intro: 'চর ফকিরা উচ্চ বিদ্যালয় রজতজয়ন্তী উদযাপন কমিটি',
    sections: [['যোগাযোগের তথ্য প্রকাশের অপেক্ষায়', 'কমিটির অনুমোদিত ফোন নম্বর, ইমেইল ও অনুষ্ঠানস্থলের ঠিকানা এখানে পাওয়া যাবে।']],
  },
  '/registration/success': {
    title: 'নিবন্ধন নিশ্চিতকরণ',
    intro: 'জমা দেওয়ার পর নিবন্ধন আইডি ও কার্ড ফর্মের নিশ্চিতকরণ অংশে দেখানো হয়।',
    sections: [],
  },
}

export function PortalPage({ path }: { path: string }) {
  const page = pages[path]
  const section = path.slice(1)
  const hasFeed = ['schedule', 'gallery', 'memories', 'sponsors', 'guestbook', 'contact'].includes(section)
  if (!page) return <main id="main" className="shell portal-page">
    <h1>পৃষ্ঠাটি পাওয়া যায়নি</h1>
    <a className="form-link" href="/">প্রচ্ছদে ফিরে যান</a>
  </main>

  return <main id="main" className="portal-page">
    <div className="page-banner">
      <div className="shell">
        <a className="page-crumb" href="/">প্রচ্ছদ</a>
        <h1>{page.title}</h1>
        <p>{page.intro}</p>
      </div>
    </div>
    <div className="shell page-body">
      {section === 'batches' && <BatchSummary />}
      {hasFeed && <ContentFeed section={section} empty={page.sections[0][0]} />}
      {(section === 'about' ? page.sections : []).map(([title, description]) => <section className="notice" key={title}>
        <h2>{title}</h2>
        <p>{description}</p>
      </section>)}
      {path === '/about' && <div className="flex flex-wrap gap-4">
        <a className="button" href="/registration">নিবন্ধন করুন</a>
        <a className="button" href="/schedule">সময়সূচি দেখুন</a>
      </div>}
      {path === '/about' && <section className="notice faq">
        <h2>সাধারণ প্রশ্ন</h2>
        <details><summary>একই মোবাইল নম্বর দিয়ে আবার নিবন্ধন করা যাবে?</summary><p>হ্যাঁ। প্রতিটি নিবন্ধনের জন্য আলাদা নিবন্ধন আইডি পাওয়া যাবে।</p></details>
        <details><summary>পেমেন্ট জমা দেওয়ার পর কী হবে?</summary><p>নিবন্ধন আইডি দেওয়া হবে। আয়োজকেরা আলাদাভাবে পেমেন্ট যাচাই করবেন।</p></details>
        <details><summary>আগের কার্ড কীভাবে পাব?</summary><p><a className="form-link" href="/my-registration">আমার নিবন্ধন</a> পৃষ্ঠায় মোবাইল নম্বর যাচাই করুন।</p></details>
      </section>}
      {path === '/registration/success' && <a className="form-link" href="/verify">কার্ডের QR কোড দিয়ে যাচাই করুন</a>}
    </div>
  </main>
}
