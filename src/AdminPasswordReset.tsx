import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'

export function AdminPasswordReset({ onBack }: { onBack?: () => void }) {
  const [token] = useState(() => {
    if (onBack) return ''
    const params = new URLSearchParams(window.location.hash.slice(1))
    return params.get('type') === 'recovery' ? params.get('access_token') ?? '' : ''
  })
  const [tokenHash] = useState(() => onBack ? '' : new URLSearchParams(window.location.hash.slice(1)).get('token') ?? '')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!onBack && window.location.hash) history.replaceState(null, '', window.location.pathname)
  }, [onBack])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || done) return
    const fields = new FormData(event.currentTarget)
    if (!onBack && fields.get('password') !== fields.get('confirm')) {
      setError('দুইবার একই পাসওয়ার্ড লিখুন।')
      return
    }
    setBusy(true)
    setError('')
    try {
      const response = await fetch(onBack ? '/api/admin/recover' : '/api/admin/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
        body: JSON.stringify(onBack ? { email: fields.get('email') } : { password: fields.get('password'), tokenHash: tokenHash || undefined }),
      })
      const result = await response.json() as { message?: string }
      if (response.ok) setDone(true)
      else setError(result.message ?? 'অনুরোধটি সম্পন্ন হয়নি। আবার চেষ্টা করুন।')
    } catch { setError('সেবা এখন পাওয়া যাচ্ছে না। আবার চেষ্টা করুন।') }
    finally { setBusy(false) }
  }

  return <form className="admin-fields" onSubmit={submit}>
    <h2>{onBack ? 'পাসওয়ার্ড রিসেট' : 'নতুন পাসওয়ার্ড দিন'}</h2>
    {done ? <p role="status">{onBack
      ? 'এই ঠিকানায় অ্যাডমিন অ্যাকাউন্ট থাকলে রিসেট লিংক পাঠানো হয়েছে।'
      : 'পাসওয়ার্ড পরিবর্তন হয়েছে। নতুন পাসওয়ার্ড দিয়ে লগইন করুন।'}</p>
      : !onBack && !token && !tokenHash ? <p role="alert">রিসেট লিংকটি মেয়াদোত্তীর্ণ বা সঠিক নয়। লগইন পেজ থেকে নতুন লিংক চান।</p>
      : <>
        {onBack ? <label className="form-field">অ্যাডমিন ইমেইল<input name="email" type="email" required maxLength={254} autoComplete="email" placeholder="Email address" /></label> : <>
          <label className="form-field">নতুন পাসওয়ার্ড<input name="password" type="password" required minLength={8} maxLength={256} autoComplete="new-password" /></label>
          <label className="form-field">পাসওয়ার্ড আবার লিখুন<input name="confirm" type="password" required minLength={8} maxLength={256} autoComplete="new-password" /></label>
        </>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="button" disabled={busy} type="submit">{busy ? 'অপেক্ষা করুন…' : onBack ? 'রিসেট লিংক পাঠান' : 'পাসওয়ার্ড সংরক্ষণ করুন'}</button>
      </>}
    {onBack ? <button className="form-link" type="button" onClick={onBack}>লগইনে ফিরুন</button>
      : <a className="form-link" href="/admin">লগইনে ফিরুন</a>}
  </form>
}
