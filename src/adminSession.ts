import { useEffect, useState } from 'react'
import type { AdminSession } from './AdminPayments'

function sessionRequest(action: 'session' | 'logout', token?: string) {
  const send = () => fetch('/api/admin/' + action, {
    method: 'POST',
    headers: token ? { Authorization: 'Bearer ' + token } : undefined,
  })
  return navigator.locks ? navigator.locks.request('cfhs-admin-session', send) : send()
}

export function useAdminSession() {
  const [session, setSession] = useState<AdminSession | null>()
  const [retry, setRetry] = useState(0)
  const [error, setError] = useState('')
  const [signingOut, setSigningOut] = useState(false)

  useEffect(() => {
    if (session === null || signingOut) return
    let stopped = false
    let pending = false
    let timer: number | undefined
    const refresh = async () => {
      if (pending || stopped) return
      pending = true
      window.clearTimeout(timer)
      try {
        const response = await sessionRequest('session')
        if (stopped) return
        if (response.status === 401 || response.status === 403) {
          setError('')
          setSession(null)
          return
        }
        if (!response.ok) throw new Error()
        const next = await response.json() as AdminSession
        if (stopped) return
        if (!next.role || !next.token || !Number.isFinite(next.expiresAt)) throw new Error()
        setError('')
        setSession(next)
      } catch {
        if (stopped) return
        setError('সেশন যাচাই করা যাচ্ছে না। আবার চেষ্টা করুন।')
        timer = window.setTimeout(refresh, 15_000)
      } finally { pending = false }
    }
    const resume = () => {
      if (document.visibilityState === 'visible' && (!session || session.expiresAt <= Date.now() + 60_000)) {
        void refresh()
      }
    }
    if (session) timer = window.setTimeout(refresh, Math.max(0, session.expiresAt - Date.now() - 60_000))
    else void refresh()
    document.addEventListener('visibilitychange', resume)
    return () => {
      stopped = true
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', resume)
    }
  }, [session, retry, signingOut])

  const logout = async () => {
    setSigningOut(true)
    setError('')
    try {
      const response = await sessionRequest('logout', session?.token)
      if (!response.ok) throw new Error()
      setSession(null)
      return true
    } catch {
      setError('লগআউট করা যায়নি। আবার চেষ্টা করুন।')
      return false
    } finally { setSigningOut(false) }
  }

  return { session, setSession, error, signingOut, logout, retrySession: () => setRetry(value => value + 1) }
}
