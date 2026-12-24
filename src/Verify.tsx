import { useEffect, useState } from 'react'

const labels = {
  submitted: 'পেমেন্টের তথ্য জমা হয়েছে',
  unverified: 'লেনদেন যাচাই বাকি',
  verified: 'পেমেন্ট যাচাই হয়েছে',
  rejected: 'পেমেন্টে সমস্যা পাওয়া গেছে',
}
type Result = { registrationId: string; paymentStatus: keyof typeof labels }

export function Verify() {
  const [result, setResult] = useState<Result>()
  const [message, setMessage] = useState('নিবন্ধন যাচাই করা হচ্ছে…')

  useEffect(() => {
    const reference = new URLSearchParams(window.location.search).get('ref')
    if (!reference) {
      setMessage('নিবন্ধন কার্ডের QR কোড স্ক্যান করে এই পৃষ্ঠায় আসুন।')
      return
    }
    const controller = new AbortController()
    async function verify() {
      try {
        const response = await fetch('/api/registration/verify', {
          method: 'POST',
          body: reference,
          signal: controller.signal,
        })
        if (response.ok) {
          setResult(await response.json() as Result)
        } else {
          const data = await response.json() as { message: string }
          setMessage(data.message)
        }
      } catch {
        if (!controller.signal.aborted) setMessage('এখন যাচাই করা যাচ্ছে না। পরে আবার চেষ্টা করুন।')
      }
    }
    void verify()
    return () => controller.abort()
  }, [])

  return <main id="main" className="shell registration">
    <h1>নিবন্ধন যাচাই</h1>
    <section className="notice" role="status">
      {result ? <>
        <h2>নিবন্ধন পাওয়া গেছে</h2>
        <p>নিবন্ধন আইডি: <strong dir="ltr">{result.registrationId}</strong></p>
        <p>পেমেন্টের অবস্থা: {labels[result.paymentStatus]}</p>
      </> : <p>{message}</p>}
    </section>
  </main>
}
