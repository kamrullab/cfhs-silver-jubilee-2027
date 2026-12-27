import { useEffect } from 'react'
import { useHomeContent, useInclusions } from './PortalContent'
import { JubileeInclusions } from './JubileeDetails'
import './about.css'

export function AboutPage() {
  const { fields } = useHomeContent()
  const inclusions = useInclusions()
  useEffect(() => {
    if (window.location.hash === '#faq') document.getElementById('faq')?.scrollIntoView()
  }, [])

  return <main id="main" className="about-page">
    <header className="about-hero">
      <div className="shell about-hero-layout">
        <div className="about-intro">
          <p className="about-school">চর ফকিরা উচ্চ বিদ্যালয় · রজতজয়ন্তী ২০২৭</p>
          <h1>২৫ বছরের স্মৃতি, একসাথে আগামীর পথে</h1>
        </div>
        <div className="about-emblem"><img src="/jubilee-logo.png" alt="" width={400} height={400} /></div>
      </div>
    </header>
    <div className="shell about-body">
      <section className="about-summary" aria-label="আয়োজনের পরিচিতি">
        <p>পুরোনো সহপাঠী ও প্রিয় শিক্ষকদের সঙ্গে আবার দেখা হবে। বিদ্যালয়ের স্মৃতি ভাগ করে নিতে প্রাক্তন ও বর্তমান শিক্ষার্থী, শিক্ষক, অতিথি ও শুভানুধ্যায়ীদের নিয়ে এই দুই দিনের আয়োজন।</p>
        <nav className="about-actions" aria-label="আয়োজনে অংশ নিন">
          <a className="about-primary" href="/registration">রেজিস্ট্রেশন করুন</a>
          <a href="/school-archive">বিদ্যালয়ের আর্কাইভ <span aria-hidden="true">→</span></a>
          <a href="/schedule">সময়সূচি দেখুন <span aria-hidden="true">→</span></a>
        </nav>
      </section>
      <dl className="about-event-facts">
        {fields.dates && <div><dt>অনুষ্ঠানের তারিখ</dt><dd>{fields.dates.title}</dd></div>}
        {fields.venue && <div><dt>আয়োজনস্থল</dt><dd>{fields.venue.title}</dd></div>}
      </dl>
      <div className="about-participation">
        <section className="about-audience">
          <h2>কারা অংশ নিতে পারবেন?</h2>
          <ul>
            <li>প্রাক্তন ও বর্তমান শিক্ষার্থী</li>
            <li>বর্তমান ও প্রাক্তন শিক্ষক</li>
            <li>অতিথি ও শুভানুধ্যায়ীরা</li>
          </ul>
        </section>
        <JubileeInclusions items={inclusions ?? []} />
      </div>
      <section className="about-questions" id="faq" aria-labelledby="about-questions-title">
        <h2 id="about-questions-title">আপনার প্রশ্ন</h2>
        <details><summary>একই মোবাইল নম্বর দিয়ে আবার রেজিস্ট্রেশন করা যাবে?</summary>
          <p>হ্যাঁ। প্রতিটি রেজিস্ট্রেশনের জন্য আলাদা রেজিস্ট্রেশন আইডি পাওয়া যাবে।</p></details>
        <details><summary>পেমেন্ট জমা দেওয়ার পর কী হবে?</summary>
          <p>রেজিস্ট্রেশন আইডি দেওয়া হবে। আয়োজকেরা আলাদাভাবে পেমেন্ট যাচাই করবেন।</p></details>
        <details><summary>রেজিস্ট্রেশন কার্ড কীভাবে ডাউনলোড করব?</summary>
          <p>রেজিস্ট্রেশন জমা দেওয়ার পর নিশ্চিতকরণ পেজে কার্ড ডাউনলোড করতে পারবেন। রেজিস্ট্রেশন খুঁজতে <a className="form-link" href="/my-registration">আমার রেজিস্ট্রেশন</a> পেজে মোবাইল নম্বর দিন।</p></details>
        <a className="form-link about-contact" href="/contact">আয়োজকদের সঙ্গে যোগাযোগ করুন <span aria-hidden="true">→</span></a>
      </section>
    </div>
  </main>
}
