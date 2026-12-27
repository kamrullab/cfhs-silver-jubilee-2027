import { useState } from 'react'
import { CardPreview } from './CardPreview'
import type { CardSnapshot } from './CardPreview'
import './registrationSuccess.css'

export function RegistrationSuccess({ id, card, mobile }: {
  id?: string; card?: CardSnapshot; mobile?: string
}) {
  const [choice, setChoice] = useState(0)
  const guest = card?.guests[choice - 1]
  const pass = card && (guest ? {
    id: card.id, fullName: guest.name, verificationReference: guest.verificationReference,
    category: 'অতিথি', guestNumber: choice,
  } : card)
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
          </dl>
          {mobile && card && <dl className="success-details private-registration-details">
            <div><dt>পূর্ণ নাম</dt><dd>{card.fullName}</dd></div>
            <div><dt>মোবাইল নম্বর</dt><dd><bdi dir="ltr">{mobile}</bdi></dd></div>
            <div><dt>রেজিস্ট্রেশনের ধরন</dt><dd>{card.category}{card.batch && ` · ব্যাচ ${card.batch}`}</dd></div>
          </dl>}
          <section className="success-card" aria-labelledby="success-card-heading">
            <h2 id="success-card-heading">প্রবেশপত্র</h2>
            {card && card.guests.length > 0 && <label className="form-field entry-pass-switch">প্রবেশপত্র বেছে নিন
              <select value={choice} onChange={event => setChoice(Number(event.target.value))}>
                <option value={0}>মূল প্রবেশপত্র · {card.fullName}</option>
                {card.guests.map((item, index) => <option key={item.verificationReference} value={index + 1}>
                  অতিথি {(index + 1).toLocaleString('bn-BD')} · {item.name}
                </option>)}
              </select>
            </label>}
            {pass ? <CardPreview key={pass.verificationReference} snapshot={pass} /> : <p>কার্ডটি এখন পাওয়া যাচ্ছে না। প্রয়োজন হলে আয়োজকদের সঙ্গে যোগাযোগ করুন।</p>}
          </section>
        </> : <>
          <h2>আগের রেজিস্ট্রেশন খুঁজুন</h2>
          <p>রেজিস্ট্রেশনের সময় যে মোবাইল নম্বর দিয়েছিলেন, সেটি দিয়ে খুঁজতে পারবেন।</p>
        </>}
        <nav className="success-actions" aria-label="পরবর্তী পদক্ষেপ">
          <a href="/my-registration">আমার রেজিস্ট্রেশন <span aria-hidden="true">→</span></a>
          <a href={id ? '/contact' : '/registration'}>{id ? 'যোগাযোগ' : 'নতুন রেজিস্ট্রেশন'}</a>
        </nav>
      </section>
    </div>
  </main>
}
