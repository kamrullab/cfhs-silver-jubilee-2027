import { CardPreview } from './CardPreview'
import type { CardSnapshot } from './CardPreview'
import './registrationSuccess.css'

export function RegistrationSuccess({ id, card, mobile, accessLink }: {
  id?: string; card?: CardSnapshot; mobile?: string; accessLink?: string
}) {
  const paymentStatus = card?.paymentStatus
  return <main id="main" className="success-page">
    <header className="success-hero">
      <div className="shell">
        <img src="/jubilee-logo.png" alt="" width={400} height={400} />
        <h1>{mobile ? 'রেজিস্ট্রেশনের বিস্তারিত' : id ? 'রেজিস্ট্রেশন সম্পন্ন হয়েছে' : 'রেজিস্ট্রেশন কনফার্মেশন'}</h1>
        <p>{id ? 'আপনার রেজিস্ট্রেশন আইডি সংরক্ষণ করুন।' : 'রজতজয়ন্তী ২০২৭'}</p>
      </div>
    </header>
    <div className="shell success-body">
      <section className="success-panel" aria-label="রেজিস্ট্রেশনের তথ্য">
        {id ? <>
          <dl className="success-details">
            <div className="success-id"><dt>রেজিস্ট্রেশন আইডি</dt><dd><bdi dir="ltr">{id}</bdi></dd></div>
            <div><dt>পেমেন্টের অবস্থা</dt><dd data-status={paymentStatus ?? 'submitted'}>
              {paymentStatus === 'verified' ? card?.paymentAutoApproved ? 'অনুমোদিত' : 'যাচাই হয়েছে'
                : paymentStatus === 'rejected' ? 'পেমেন্টে সমস্যা পাওয়া গেছে' : paymentStatus ? 'লেনদেন যাচাই বাকি' : 'পেমেন্টের অবস্থা পাওয়া যায়নি'}
            </dd></div>
          </dl>
          {mobile && card && <dl className="success-details private-registration-details">
            <div><dt>পূর্ণ নাম</dt><dd>{card.fullName}</dd></div>
            <div><dt>মোবাইল নম্বর</dt><dd><bdi dir="ltr">{mobile}</bdi></dd></div>
            <div><dt>ইমেইল</dt><dd><bdi>{card.email}</bdi></dd></div>
            <div><dt>রেজিস্ট্রেশনের ধরন</dt><dd>{card.category}{card.batch && ` · ব্যাচ ${card.batch}`}</dd></div>
          </dl>}
          {card?.paymentAutoApproved && <p className="success-payment-note">প্রয়োজনে পেমেন্ট যাচাই করা হতে পারে।</p>}
          <section className="success-card" aria-labelledby="success-card-heading">
            <h2 id="success-card-heading">রেজিস্ট্রেশন কার্ড</h2>
            {card ? <CardPreview snapshot={mobile ? { ...card, maskedMobile: mobile } : card} /> : <p>কার্ডটি এখন পাওয়া যাচ্ছে না। প্রয়োজন হলে আয়োজকদের সঙ্গে যোগাযোগ করুন।</p>}
          </section>
        </> : <>
          <h2>আগের রেজিস্ট্রেশন খুঁজুন</h2>
          <p>রেজিস্ট্রেশনের সময় যে মোবাইল নম্বর দিয়েছিলেন, সেটি দিয়ে খুঁজতে পারবেন।</p>
        </>}
        <nav className="success-actions" aria-label="পরবর্তী পদক্ষেপ">
          {accessLink && <a href={accessLink}>বিস্তারিত দেখুন ও ব্যক্তিগত লিংক সংরক্ষণ করুন</a>}
          <a href="/my-registration">আমার রেজিস্ট্রেশন <span aria-hidden="true">→</span></a>
          <a href={id ? '/contact' : '/registration'}>{id ? 'যোগাযোগ' : 'নতুন রেজিস্ট্রেশন'}</a>
        </nav>
      </section>
    </div>
  </main>
}
