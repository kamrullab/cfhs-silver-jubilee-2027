import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { PublicNotice, PublicPageFrame } from './PublicPageFrame'
import { publicPreview } from './publicPreview'

const labels = {
  submitted: 'পেমেন্টের তথ্য জমা হয়েছে',
  unverified: 'লেনদেন যাচাই বাকি',
  verified: 'পেমেন্ট যাচাই হয়েছে',
  rejected: 'পেমেন্টে সমস্যা পাওয়া গেছে',
}
type Result = { registrationId: string; paymentStatus: keyof typeof labels }
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function readReference(value: string) {
  if (uuid.test(value)) return value
  try {
    const url = new URL(value)
    return /\/verify\/?$/.test(url.pathname) ? url.searchParams.get('ref') : null
  } catch { return null }
}

export function Verify() {
  const initial = new URLSearchParams(window.location.search).get('ref') ?? ''
  const [result, setResult] = useState<Result>()
  const [input, setInput] = useState(initial)
  const [request, setRequest] = useState(() => ({ reference: initial, count: 0 }))
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(Boolean(initial))

  useEffect(() => {
    if (publicPreview || !request.reference) return
    setBusy(true)
    setResult(undefined)
    setMessage('')
    const controller = new AbortController()
    async function verify() {
      try {
        const response = await fetch('/api/registration/verify', {
          method: 'POST',
          body: request.reference,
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
      } finally { if (!controller.signal.aborted) setBusy(false) }
    }
    void verify()
    return () => controller.abort()
  }, [request])

  function submit(event: FormEvent) {
    event.preventDefault()
    if (publicPreview) {
      setMessage('')
      setResult({ registrationId: 'CFHS-SJ27-000125', paymentStatus: 'submitted' })
      return
    }
    const reference = readReference(input.trim())
    if (!reference || !uuid.test(reference)) {
      setResult(undefined)
      setMessage('কার্ডের কিউআর কোড থেকে পাওয়া সঠিক লিংক বা রেফারেন্স দিন।')
      return
    }
    setRequest(previous => ({ reference, count: previous.count + 1 }))
  }

  return <PublicPageFrame tone="blue" title="কার্ড ভেরিফিকেশন" intro="কার্ডের কিউআর কোড স্ক্যান করুন অথবা কিউআর লিংক দিয়ে রেজিস্ট্রেশনের অবস্থা দেখুন।">
    {publicPreview ? <form className="notice service-form" onSubmit={submit}>
      <p>পরীক্ষার জন্য একটি নমুনা রেজিস্ট্রেশনের ফল দেখুন।</p>
      <button className="button" type="submit">নমুনা যাচাই দেখুন</button>
    </form> : <form className="notice service-form" onSubmit={submit}>
      <label className="form-field">কিউআর লিংক বা যাচাই রেফারেন্স
        <input type="text" required value={input} onChange={event => setInput(event.target.value)}
          maxLength={2048} autoComplete="off" spellCheck={false} dir="ltr" />
      </label>
      <button className="button" type="submit" disabled={busy}>{busy ? 'যাচাই হচ্ছে…' : 'কার্ড ভেরিফাই করুন'}</button>
      {message && <p className="form-error" role="alert">{message}</p>}
    </form>}
    {result && <PublicNotice title="রেজিস্ট্রেশন পাওয়া গেছে">
      <div role="status">
        <p>রেজিস্ট্রেশন আইডি: <strong dir="ltr">{result.registrationId}</strong></p>
        <p>পেমেন্ট স্ট্যাটাস: {labels[result.paymentStatus]}</p>
      </div>
    </PublicNotice>}
    <div className="public-page-actions"><a href="/my-registration" className="form-link">নিজের রেজিস্ট্রেশন কার্ড খুঁজুন</a></div>
  </PublicPageFrame>
}
