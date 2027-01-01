import { ConfirmationServiceError } from '../../_lib/confirmationServiceError'
import { publicCardSnapshot } from '../../_lib/renderConfirmation'
import type { Snapshot } from '../../_lib/renderConfirmation'
import { attendanceCode } from '../../../src/attendanceInput'
import { adminPortal } from '../../_lib/adminPortal'
import { CardActionError, runAdminCardAction } from '../../_lib/adminCardActions'
import { fetchStoredRegistrationCard } from '../../_lib/confirmationDelivery'
import type { ConfirmationEnv } from '../../_lib/renderConfirmation'
import { validateEventConfig } from '../../_lib/eventConfigInput'
import { sendAttendanceEmail } from '../../_lib/attendanceEmail'
import type { GateResult } from '../../_lib/attendanceEmail'
import { productionOrigin } from '../../../src/siteOrigin'

type Env = ConfirmationEnv & { SUPABASE_ANON_KEY?: string }
type Context = { request: Request; env: Env }
const roles = new Set(['super_admin', 'registration_admin', 'finance_admin', 'event_manager'])
const states = new Set(['submitted', 'unverified', 'verified', 'rejected'])

type AuthTokens = { access_token: string; refresh_token: string; expires_in: number }

function adminCookie(token = '') {
  return `cfhs_admin_refresh=${encodeURIComponent(token)}; Path=/api/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=${token ? 604800 : 0}`
}

function json(data: unknown, status = 200, cookie?: string) {
  const headers = new Headers({ 'Cache-Control': 'private, no-store' })
  if (cookie) headers.set('Set-Cookie', cookie)
  return Response.json(data, { status, headers })
}

function isDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000-')) return false
  const date = new Date(`${value}T00:00:00Z`)
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value
}

export async function onRequest({ request, env }: Context) {
  const { SUPABASE_URL: base, SUPABASE_ANON_KEY: anon, SUPABASE_SERVICE_ROLE_KEY: service } = env
  if (!base || !anon || !service) return json({ message: 'অ্যাডমিন সেবা এখনো চালু হয়নি।' }, 503)
  const url = new URL(request.url)
  const action = url.pathname.split('/').pop()
  const write = request.method === 'POST'
  if ((write && request.headers.get('Origin') !== url.origin)
    || (!write && request.method !== 'GET')) return json({ message: 'অনুরোধটি অনুমোদিত নয়।' }, 403)

  const authHeaders = { apikey: anon, 'Content-Type': 'application/json' }
  const serverHeaders = { apikey: service, Authorization: `Bearer ${service}`, 'Content-Type': 'application/json' }
  const endpoint = (path: string) => new URL(path, base)
  const body = async () => {
    if (!request.body) return null
    const reader = request.body.getReader()
    const decoder = new TextDecoder()
    let text = '', size = 0
    try {
      while (true) {
        const chunk = await reader.read()
        if (chunk.done) break
        size += chunk.value.length
        if (size > (action === 'portal-content' ? 32768 : 8192)) { await reader.cancel(); return null }
        text += decoder.decode(chunk.value, { stream: true })
      }
      return JSON.parse(text + decoder.decode()) as Record<string, unknown> | null
    } catch { return null } finally { reader.releaseLock() }
  }

  try {
    let authorization = request.headers.get('Authorization')
    let tokens: AuthTokens | undefined
    const reset = write && action === 'reset-password' ? await body() : null
    if (reset && typeof reset.tokenHash === 'string' && !authorization) {
      if (!/^[0-9a-f]{56,128}$/i.test(reset.tokenHash) || typeof reset.password !== 'string'
        || reset.password.length < 8 || reset.password.length > 256) {
        return json({ message: 'রিসেট লিংক বা পাসওয়ার্ড সঠিক নয়।' }, 400)
      }
      const verified = await fetch(endpoint('/auth/v1/verify'), {
        method: 'POST', headers: authHeaders,
        body: JSON.stringify({ token_hash: reset.tokenHash, type: 'recovery' }),
      })
      if (verified.status === 429) return json({ message: 'কিছুক্ষণ অপেক্ষা করে আবার চেষ্টা করুন।' }, 429)
      if (!verified.ok) return json({ message: 'রিসেট লিংকটির মেয়াদ শেষ হয়েছে অথবা এটি ব্যবহৃত হয়েছে।' }, 400)
      const session = await verified.json() as Partial<AuthTokens>
      if (!session.access_token) throw new Error()
      authorization = `Bearer ${session.access_token}`
    }
    if (write && action === 'recover') {
      const data = await body()
      const email = typeof data?.email === 'string' ? data.email.trim() : ''
      if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return json({ message: 'সঠিক ইমেইল ঠিকানা দিন।' }, 400)
      }
      const recover = endpoint('/auth/v1/recover')
      recover.searchParams.set('redirect_to', productionOrigin + '/admin/reset-password')
      const response = await fetch(recover, {
        method: 'POST', headers: authHeaders, body: JSON.stringify({ email }),
      })
      if (response.status === 429) return json({ message: 'কিছুক্ষণ অপেক্ষা করে আবার চেষ্টা করুন।' }, 429)
      if (!response.ok) return json({ message: 'রিসেট ইমেইল পাঠানো যায়নি। পরে আবার চেষ্টা করুন।' }, 502)
      return json({ requested: true })
    }
    if (write && action === 'logout') {
      const response = json({ signedOut: true }, 200, adminCookie())
      if (authorization?.startsWith('Bearer ')) {
        await fetch(endpoint('/auth/v1/logout?scope=local'), {
          method: 'POST', headers: { ...authHeaders, Authorization: authorization },
        }).catch(() => undefined)
      }
      return response
    }
    if (write && action === 'session') {
      const cookie = request.headers.get('Cookie')?.match(/(?:^|; *)cfhs_admin_refresh=([^;]+)/)?.[1]
      if (!cookie) return json({ message: 'আবার লগইন করুন।' }, 401)
      const refresh = await fetch(endpoint('/auth/v1/token?grant_type=refresh_token'), {
        method: 'POST', headers: authHeaders,
        body: JSON.stringify({ refresh_token: decodeURIComponent(cookie) }),
      })
      if ([400, 401, 403].includes(refresh.status)) return json({ message: 'আবার লগইন করুন।' }, 401, adminCookie())
      if (!refresh.ok) throw new Error()
      tokens = await refresh.json() as AuthTokens
    }
    if (write && action === 'login') {
      const data = await body()
      if (typeof data?.email !== 'string' || typeof data.password !== 'string'
        || data.email.length > 254 || data.password.length > 256) {
        return json({ message: 'ইমেইল ও পাসওয়ার্ড দিন।' }, 400)
      }
      const login = await fetch(endpoint('/auth/v1/token?grant_type=password'), {
        method: 'POST', headers: authHeaders,
        body: JSON.stringify({ email: data.email.trim(), password: data.password }),
      })
      if (login.status === 429) return json({ message: 'কিছুক্ষণ অপেক্ষা করে আবার চেষ্টা করুন।' }, 429)
      if (!login.ok) return json({ message: 'লগইন করা যায়নি। ইমেইল ও পাসওয়ার্ড দেখে আবার চেষ্টা করুন।' }, 401)
      tokens = await login.json() as AuthTokens
    }
    if (tokens) authorization = `Bearer ${tokens.access_token}`
    if (!authorization?.startsWith('Bearer ')) return json({ message: 'আগে অ্যাডমিন হিসেবে লগইন করুন।' }, 401)
    const authenticated = await fetch(endpoint('/auth/v1/user'), { headers: { ...authHeaders, Authorization: authorization } })
    if (authenticated.status === 429 || authenticated.status >= 500) throw new Error()
    if (!authenticated.ok) return json({ message: 'সেশন শেষ হয়েছে। আবার লগইন করুন।' }, 401)
    const user = await authenticated.json() as { id: string }
    if (!/^[0-9a-f-]{36}$/i.test(user.id)) throw new Error()
    const access = await fetch(endpoint(`/rest/v1/admin_users?select=role&active=eq.true&user_id=eq.${user.id}`), { headers: serverHeaders })
    if (!access.ok) throw new Error()
    const [admin] = await access.json() as { role: string }[]
    if (!admin || !roles.has(admin.role)) return json({ message: 'অ্যাডমিন অনুমতি নেই।' }, 403, tokens ? adminCookie() : undefined)
    if (write && action === 'reset-password') {
      const data = reset
      if (typeof data?.password !== 'string' || data.password.length < 8 || data.password.length > 256) {
        return json({ message: 'পাসওয়ার্ড ৮ থেকে ২৫৬ অক্ষরের হতে হবে।' }, 400)
      }
      const response = await fetch(endpoint('/auth/v1/user'), {
        method: 'PUT', headers: { ...authHeaders, Authorization: authorization },
        body: JSON.stringify({ password: data.password }),
      })
      if (response.status === 429) return json({ message: 'কিছুক্ষণ অপেক্ষা করে আবার চেষ্টা করুন।' }, 429)
      if (!response.ok) return json({ message: 'পাসওয়ার্ড পরিবর্তন করা যায়নি। প্রয়োজনে নতুন রিসেট লিংক নিন।' }, 400)
      return json({ changed: true }, 200, adminCookie())
    }
    if (tokens) return json({
      role: admin.role, token: tokens.access_token, expiresAt: Date.now() + tokens.expires_in * 1000,
    }, 200, adminCookie(tokens.refresh_token))

    if (action === 'portal-content') {
      if (!['super_admin', 'event_manager'].includes(admin.role)) return json({ message: 'কনটেন্ট সম্পাদনার অনুমতি নেই।' }, 403)
      return await adminPortal({ url, base, headers: serverHeaders, write, input: write ? await body() : null, json })
    }

    if (action === 'attendance-gate') {
      if (!['super_admin', 'event_manager'].includes(admin.role)) {
        return json({ message: 'চেক-ইন করার অনুমতি নেই।' }, 403)
      }
      if (!write) return json({ emailConfigured: Boolean(env.RESEND_API_KEY && env.RESEND_FROM_EMAIL) })
      const data = await body()
      const reference = data?.reference
      const code = attendanceCode(data?.code ?? data?.serial)
      const validReference = typeof reference === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(reference)
      if (!validReference && !code) return json({ message: 'সঠিক রেজিস্ট্রেশন কোড বা QR দিন।' }, 400)
      const response = await fetch(endpoint('/rest/v1/rpc/event_gate_check_in'), {
        method: 'POST', headers: serverHeaders,
        body: JSON.stringify({ p_actor: user.id, p_code: code, p_reference: validReference ? reference : null }),
      })
      if (!response.ok) {
        const { message } = await response.json() as { message?: string }
        if (message === 'attendance_not_found') return json({ message: 'এই কোডে কোনো রেজিস্ট্রেশন পাওয়া যায়নি।' }, 404)
        if (message === 'attendance_forbidden') return json({ message: 'চেক-ইন করার অনুমতি নেই।' }, 403)
        throw new Error('Gate check-in failed')
      }
      const entry = await response.json() as GateResult
      const emailStatus = await sendAttendanceEmail(entry, env, () =>
        fetch(endpoint(`/rest/v1/attendance?id=eq.${entry.attendanceId}`), {
          method: 'PATCH', headers: serverHeaders, body: JSON.stringify({ email_sent_at: new Date().toISOString() }),
          signal: AbortSignal.timeout(5000),
        }))
      return json({
        created: entry.created, name: entry.name, registrationCode: entry.registrationCode,
        checkedInAt: entry.checkedInAt, isGuest: entry.isGuest, emailStatus,
      })
    }

    if (action === 'attendance-summary' || action === 'attendance-lookup' || action === 'attendance-check-in') {
      if (!['super_admin','event_manager'].includes(admin.role)) {
        return json({ message: 'উপস্থিতি পরিচালনার অনুমতি নেই।' }, 403)
      }
      if (write === (action === 'attendance-summary')) return json({ message: 'অনুরোধের ধরন সঠিক নয়।' }, 405)
      let rpc = 'event_attendance_summary'
      let args: Record<string, unknown> = { p_actor: user.id }
      if (write) {
        const data = await body()
        const reference = data?.reference
        if (typeof reference !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(reference)) {
          return json({ message: 'রেজিস্ট্রেশন কার্ডের সঠিক QR রেফারেন্স দিন।' }, 400)
        }
        args = { ...args, p_reference: reference }
        if (action === 'attendance-check-in') {
          const guest = data?.guestId
          if (guest !== null && (typeof guest !== 'number' || !Number.isSafeInteger(guest) || guest < 1)) {
            return json({ message: 'চেক-ইনের জন্য সঠিক অতিথি নির্বাচন করুন।' }, 400)
          }
          rpc = 'event_check_in'
          args.p_guest_id = guest
        } else rpc = 'event_attendance_lookup'
      }
      const response = await fetch(endpoint(`/rest/v1/rpc/${rpc}`), {
        method: 'POST', headers: serverHeaders, body: JSON.stringify(args),
      })
      if (!response.ok) {
        const { message } = await response.json() as { message?: string }
        if (message === 'attendance_forbidden') return json({ message: 'উপস্থিতি পরিচালনার অনুমতি নেই।' }, 403)
        if (message === 'attendance_not_found') return json({ message: 'এই QR কোডে কোনো রেজিস্ট্রেশন পাওয়া যায়নি।' }, 404)
        if (message === 'attendance_guest_not_found') return json({ message: 'এই অতিথি ওই রেজিস্ট্রেশনের অন্তর্ভুক্ত নন।' }, 404)
        throw new Error('Attendance request failed')
      }
      return json(await response.json())
    }

    if (action === 'event-settings') {
      if (!['super_admin','event_manager','finance_admin'].includes(admin.role)) {
        return json({ message: 'ইভেন্ট সেটিংস দেখার অনুমতি নেই।' }, 403)
      }
      const change = write ? validateEventConfig(await body()) : null
      if (write && !change) return json({ message: 'সেটিংসের তথ্য আবার যাচাই করুন।' }, 400)
      if (change && admin.role !== 'super_admin' && (
        (admin.role === 'event_manager' && change.section !== 'event')
        || (admin.role === 'finance_admin' && change.section === 'event'))) {
        return json({ message: 'এই সেটিংস পরিবর্তনের অনুমতি নেই।' }, 403)
      }
      const rpc = change ? 'admin_save_event_config' : 'admin_event_config'
      const args = change ? { p_actor: user.id, p_section: change.section, p_version: change.version, p_values: change.values }
        : { p_actor: user.id }
      const response = await fetch(endpoint(`/rest/v1/rpc/${rpc}`), {
        method: 'POST', headers: serverHeaders, body: JSON.stringify(args),
      })
      if (!response.ok) {
        const { message } = await response.json() as { message?: string }
        if (message === 'settings_forbidden') return json({ message: 'এই সেটিংস পরিবর্তনের অনুমতি নেই।' }, 403)
        if (message?.includes('registration_window_order')) return json({ message: 'শেষ সময় শুরুর সময়ের পরে হতে হবে।' }, 400)
        if (message === 'settings_conflict') return json({ message: 'সেটিংস অন্য কেউ বদলেছেন। আবার লোড করে চেষ্টা করুন।' }, 409)
        if (message === 'settings_not_ready') return json({
          message: 'রেজিস্ট্রেশন খোলা রাখতে সক্রিয় ফি ও পেমেন্ট গন্তব্য প্রয়োজন। সক্রিয় অবদান খাত ৫০টির মধ্যে রাখুন।',
        }, 409)
        if (message === 'settings_payment_details_required') return json({ message: 'চালু পেমেন্ট মাধ্যমের প্রাপকের নম্বর বা ব্যাংক তথ্য দিন।' }, 400)
        if (message === 'settings_not_found') return json({ message: 'অবদানের খাতটি পাওয়া যায়নি।' }, 404)
        throw new Error('Event settings unavailable')
      }
      const result = await response.json()
      return change ? json({ version: result }) : json({ settings: result })
    }

    if (action === 'batches') {
      if (!['super_admin', 'registration_admin'].includes(admin.role)) {
        return json({ message: 'ব্যাচ ব্যবস্থাপনার অনুমতি নেই।' }, 403)
      }
      let rpc = 'admin_list_batches'
      let args: object = { p_actor: user.id }
      if (write) {
        const data = await body()
        const operation = data?.operation
        if (!data || (operation !== 'create' && operation !== 'update' && operation !== 'delete')
          || (operation !== 'create' && (!Number.isSafeInteger(data.id) || Number(data.id) <= 0
            || !Number.isInteger(data.version) || Number(data.version) < 0 || Number(data.version) > 2147483647))
          || (operation !== 'delete' && (!Number.isInteger(data.year) || Number(data.year) < 1900
            || Number(data.year) > 2200 || typeof data.active !== 'boolean'))) {
          return json({ message: 'ব্যাচের সাল ও অবস্থা যাচাই করুন।' }, 400)
        }
        rpc = 'admin_manage_batch'
        args = { p_actor: user.id, p_action: operation,
          p_batch_id: operation === 'create' ? null : data.id,
          p_expected_version: operation === 'create' ? null : data.version,
          p_passing_year: operation === 'delete' ? null : data.year,
          p_active: operation === 'delete' ? null : data.active }
      }
      const result = await fetch(endpoint(`/rest/v1/rpc/${rpc}`), {
        method: 'POST', headers: serverHeaders, body: JSON.stringify(args),
      })
      if (!result.ok) {
        const { message } = await result.json() as { message?: string }
        if (message === 'batch_forbidden') return json({ message: 'ব্যাচ ব্যবস্থাপনার অনুমতি নেই।' }, 403)
        if (message === 'batch_duplicate') return json({ message: 'এই সালের ব্যাচ আগে থেকেই আছে।' }, 409)
        if (message === 'batch_in_use') return json({ message: 'এই ব্যাচে রেজিস্ট্রেশন আছে। মুছে ফেলার বদলে ব্যাচটি বন্ধ করতে পারেন।' }, 409)
        if (message === 'batch_conflict') return json({ message: 'ব্যাচটি অন্য কেউ বদলেছেন। তালিকা আবার লোড করুন।' }, 409)
        if (message === 'batch_missing') return json({ message: 'ব্যাচ পাওয়া যায়নি।' }, 404)
        if (message === 'batch_invalid') return json({ message: 'ব্যাচের তথ্য সঠিক নয়।' }, 400)
        throw new Error('Batch management unavailable')
      }
      const data = await result.json()
      return write ? json({ batch: data }) : json({ batches: data })
    }

    if (!write && action === 'reports') {
      const result = await fetch(endpoint('/rest/v1/rpc/admin_dashboard_report'), {
        method: 'POST', headers: serverHeaders, body: JSON.stringify({ p_actor: user.id }),
      })
      if (!result.ok) {
        const error = await result.json() as { message?: string }
        if (error.message === 'report_forbidden') return json({ message: 'রিপোর্ট দেখার অনুমতি নেই।' }, 403)
        throw new Error('Dashboard report unavailable')
      }
      return json(await result.json())
    }

    if (!write && (action === 'registrations' || action === 'registration-detail')) {
      if (!['super_admin', 'registration_admin'].includes(admin.role)) {
        return json({ message: 'রেজিস্ট্রেশনের বিস্তারিত দেখার অনুমতি নেই।' }, 403)
      }
      if (action === 'registration-detail') {
        const id = url.searchParams.get('id')
        if (!id || !/^[1-9]\d{0,15}$/.test(id)) return json({ message: 'রেজিস্ট্রেশনটি সঠিক নয়।' }, 400)
        const query = new URLSearchParams({
          id: `eq.${id}`,
          select: 'id,admin_edit_version,registration_code,full_name,mobile_e164,email,mailing_address,category,class_name,occupation,shirt_size,public_listing_consent,registration_fee_minor,guest_fee_minor,shirt_fee_minor,contributions_minor,total_minor,created_at,batches(passing_year),registration_guests(full_name,relationship,age,shirt_size),registration_contributions(amount_minor,contribution_options(label_bn)),payments(status,payment_methods(label_bn)),registration_cards(generated_at),confirmation_emails(status,last_attempt_at,submitted_at)',
        })
        const result = await fetch(endpoint(`/rest/v1/registrations?${query}`), { headers: serverHeaders })
        if (!result.ok) throw new Error('Registration details unavailable')
        const [registration] = await result.json() as unknown[]
        return registration ? json({ registration }) : json({ message: 'রেজিস্ট্রেশন পাওয়া যায়নি।' }, 404)
      }

      const q = (url.searchParams.get('q') ?? '').trim().replace(/[০-৯]/g, digit => String(digit.charCodeAt(0) - 2534))
      const batch = url.searchParams.get('batch') || null
      const status = url.searchParams.get('status') || null
      const from = url.searchParams.get('from') || null
      const through = url.searchParams.get('through') || null
      const offset = url.searchParams.get('offset') ?? '0'
      if (q.length > 160 || (batch && (!/^[1-9]\d{0,15}$/.test(batch) || !Number.isSafeInteger(Number(batch))))
        || (status && !states.has(status)) || (from && !isDate(from)) || (through && !isDate(through))
        || (from && through && from > through) || !/^\d{1,6}$/.test(offset)) {
        return json({ message: 'অনুসন্ধানের তথ্য বা তারিখের সীমা সঠিক নয়।' }, 400)
      }
      const [list, batches] = await Promise.all([
        fetch(endpoint('/rest/v1/rpc/admin_list_registrations'), {
          method: 'POST', headers: serverHeaders,
          body: JSON.stringify({ p_query: q || null, p_batch: batch ? Number(batch) : null,
            p_status: status, p_from: from, p_through: through, p_offset: Number(offset) }),
        }),
        fetch(endpoint('/rest/v1/batches?select=id,passing_year&order=passing_year.desc'), { headers: serverHeaders }),
      ])
      if (!list.ok || !batches.ok) throw new Error('Registration list unavailable')
      const rows = await list.json() as unknown[]
      return json({ registrations: rows.slice(0, 50), hasMore: rows.length > 50, batches: await batches.json() })
    }

    if (write && action === 'registration-edit') {
      if (!['super_admin', 'registration_admin'].includes(admin.role)) {
        return json({ message: 'রেজিস্ট্রেশন সম্পাদনার অনুমতি নেই।' }, 403)
      }
      const data = await body()
      const validText = (value: unknown, max: number, required = false) =>
        typeof value === 'string' && value.length <= max && (!required || Boolean(value.trim()))
      if (!data || !Number.isSafeInteger(data.id) || Number(data.id) <= 0
        || !Number.isInteger(data.version) || Number(data.version) < 0 || Number(data.version) > 2147483647
        || !validText(data.fullName, 160, true) || !validText(data.address, 500, true)
        || !validText(data.className, 80) || !validText(data.occupation, 160)) {
        return json({ message: 'নাম, ঠিকানা ও অন্যান্য তথ্য যাচাই করুন।' }, 400)
      }
      const result = await fetch(endpoint('/rest/v1/rpc/admin_edit_registration'), {
        method: 'POST', headers: serverHeaders,
        body: JSON.stringify({ p_actor: user.id, p_id: data.id, p_version: data.version,
          p_name: data.fullName, p_address: data.address, p_class: data.className, p_occupation: data.occupation }),
      })
      if (!result.ok) {
        const error = await result.json() as { message?: string }
        if (error.message === 'edit_conflict') return json({ message: 'অন্য একজন রেকর্ডটি বদলেছেন। নতুন তথ্য লোড করে আবার সম্পাদনা করুন।' }, 409)
        if (error.message === 'edit_forbidden') return json({ message: 'সম্পাদনার অনুমতি নেই।' }, 403)
        if (error.message === 'registration_missing') return json({ message: 'রেজিস্ট্রেশন পাওয়া যায়নি।' }, 404)
        if (error.message === 'invalid_edit') return json({ message: 'সম্পাদনার তথ্য সঠিক নয়।' }, 400)
        throw new Error('Registration edit failed')
      }
      return json({ version: await result.json() })
    }

    if (action === 'registration-card' || action === 'card-regenerate' || action === 'confirmation-resend') {
      if (!['super_admin', 'registration_admin'].includes(admin.role)) return json({ message: 'কার্ড বা ইমেইল ব্যবস্থাপনার অনুমতি নেই।' }, 403)
      const adminEnv = { ...env, SUPABASE_URL: base, SUPABASE_SERVICE_ROLE_KEY: service }
      if (!write && action === 'registration-card') {
        const id = url.searchParams.get('id')
        if (!id || !/^[1-9]\d{0,15}$/.test(id)) return json({ message: 'রেজিস্ট্রেশনটি সঠিক নয়।' }, 400)
        const query = new URLSearchParams({ id: `eq.${id}`, select: 'registration_code,idempotency_key' })
        const found = await fetch(endpoint(`/rest/v1/registrations?${query}`), { headers: serverHeaders })
        if (!found.ok) throw new Error('Registration lookup failed')
        const [entry] = await found.json() as { registration_code: string; idempotency_key: string }[]
        if (!entry) return json({ message: 'রেজিস্ট্রেশন পাওয়া যায়নি।' }, 404)
        if (url.searchParams.get('format') === 'preview') {
          const response = await fetch(endpoint('/rest/v1/rpc/registration_card_snapshot'), {
            method: 'POST', headers: serverHeaders, body: JSON.stringify({ p_key: entry.idempotency_key }),
          })
          if (!response.ok) throw new Error('Card snapshot unavailable')
          const card = await response.json() as Snapshot | null
          return card ? json({ card: publicCardSnapshot(card) }) : json({ message: 'আইডি কার্ডের তথ্য পাওয়া যায়নি।' }, 404)
        }
        const file = await fetchStoredRegistrationCard(adminEnv, entry.registration_code, true)
        if (file.status === 404 || file.status === 400) return json({ message: 'সংরক্ষিত আইডি কার্ড পাওয়া যায়নি।' }, 404)
        if (!file.ok || !file.body || file.headers.get('Content-Type')?.split(';')[0] !== 'image/jpeg') throw new Error('Card unavailable')
        return new Response(file.body, { headers: {
          'Content-Type': 'image/jpeg', 'Content-Disposition': `attachment; filename="${entry.registration_code}.jpg"`,
          'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff',
        } })
      }
      if (write && action === 'card-regenerate' && request.headers.get('Content-Type') === 'image/jpeg') {
        const id = Number(url.searchParams.get('id'))
        const requestId = url.searchParams.get('requestId') ?? ''
        if (!Number.isSafeInteger(id) || id <= 0 || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId) || !request.body) {
          return json({ message: 'আইডি কার্ডের অনুরোধটি সঠিক নয়।' }, 400)
        }
        const reader = request.body.getReader()
        const chunks: Uint8Array<ArrayBuffer>[] = []
        let size = 0
        try {
          while (true) {
            const chunk = await reader.read()
            if (chunk.done) break
            size += chunk.value.length
            if (size > 2 * 1024 * 1024) {
              await reader.cancel()
              return json({ message: 'আইডি কার্ডের ফাইলটি ২ এমবির মধ্যে রাখুন।' }, 413)
            }
            chunks.push(new Uint8Array(chunk.value))
          }
        } finally { reader.releaseLock() }
        const jpeg = new Blob(chunks, { type: 'image/jpeg' })
        const signature = new Uint8Array(await jpeg.slice(0, 3).arrayBuffer())
        if (size < 4 || signature[0] !== 255 || signature[1] !== 216 || signature[2] !== 255) {
          return json({ message: 'আইডি কার্ডের ছবিটি পড়া যায়নি।' }, 400)
        }
        await runAdminCardAction(adminEnv, user.id, id, 'regenerate', requestId, jpeg)
        return json({ saved: true })
      }

      if (write && action !== 'registration-card') {
        const contentType = request.headers.get('Content-Type') ?? ''
        let images: Blob[] | undefined
        let data
        if (action === 'confirmation-resend' && contentType.startsWith('multipart/form-data;') && request.body) {
          let size = 0
          const stream = request.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
            transform(chunk, controller) {
              size += chunk.length
              if (size > 20 * 1024 * 1024) throw new Error('Upload too large')
              controller.enqueue(chunk)
            },
          }))
          const form = await new Response(stream, { headers: { 'Content-Type': contentType } }).formData().catch(() => null)
          if (!form) return json({ message: 'কার্ডের ফাইলগুলো পড়া যায়নি অথবা ২০ এমবি ছাড়িয়েছে।' }, 400)
          data = { id: Number(form.get('id')), requestId: form.get('requestId') }
          images = []
          for (const file of form.getAll('card')) {
            if (typeof file === 'string' || file.type !== 'image/jpeg' || file.size < 4 || file.size > 2 * 1024 * 1024) {
              return json({ message: 'আইডি কার্ডের ছবিটি সঠিক নয়।' }, 400)
            }
            const signature = new Uint8Array(await file.slice(0, 3).arrayBuffer())
            if (signature[0] !== 255 || signature[1] !== 216 || signature[2] !== 255) {
              return json({ message: 'আইডি কার্ডের ছবিটি পড়া যায়নি।' }, 400)
            }
            images.push(file)
          }
          if (!images.length || images.length > 26) return json({ message: 'কার্ডের সংখ্যা সঠিক নয়।' }, 400)
        } else {
          data = await body()
        }
        if (!data || !Number.isSafeInteger(data.id) || Number(data.id) <= 0 || typeof data.requestId !== 'string'
          || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(data.requestId)) {
          return json({ message: 'অনুরোধের তথ্য সঠিক নয়।' }, 400)
        }
        await runAdminCardAction(adminEnv, user.id, Number(data.id), action === 'card-regenerate' ? 'regenerate' : 'resend', data.requestId, undefined, images)
        return json({ message: action === 'card-regenerate' ? 'নতুন আইডি কার্ড সংরক্ষিত হয়েছে।' : 'নিশ্চিতকরণ ইমেইল পাঠানোর জন্য জমা হয়েছে।' })
      }
      return json({ message: 'অনুরোধটি সঠিক নয়।' }, 405)
    }

    if (!['super_admin', 'finance_admin'].includes(admin.role)) return json({ message: 'পেমেন্ট রিভিউর অনুমতি নেই।' }, 403)

    if (!write && action === 'payments') {
      const id = url.searchParams.get('id')
      if (id !== null && !/^[1-9]\d{0,15}$/.test(id)) return json({ message: 'রেজিস্ট্রেশনটি সঠিক নয়।' }, 400)
      const query = new URLSearchParams({
        select: 'registration_id,method_code,transaction_id,sender_reference,screenshot_path,status,submitted_at,registrations(registration_code,full_name,total_minor)',
        order: 'submitted_at.desc,registration_id.desc', limit: '50',
      })
      const status = url.searchParams.get('status')
      const method = url.searchParams.get('method')
      const offset = url.searchParams.get('offset') ?? '0'
      if (!/^\d{1,6}$/.test(offset)) return json({ message: 'পৃষ্ঠা নম্বরটি সঠিক নয়।' }, 400)
      query.set('offset', offset)
      if (id) query.set('registration_id', 'eq.' + id)
      if (status && states.has(status)) query.set('status', `eq.${status}`)
      if (method && ['bkash','nagad','rocket','bank'].includes(method)) query.set('method_code', `eq.${method}`)
      const result = await fetch(endpoint(`/rest/v1/payments?${query}`), { headers: serverHeaders })
      if (!result.ok) throw new Error()
      const payments = await result.json() as Record<string, unknown>[]
      return json({ payments: payments.map(({ screenshot_path, ...row }) => ({ ...row, hasScreenshot: Boolean(screenshot_path) })) })
    }

    if (!write && (action === 'evidence' || action === 'history')) {
      const id = url.searchParams.get('id')
      if (!id || !/^\d{1,16}$/.test(id)) return json({ message: 'রেজিস্ট্রেশনটি সঠিক নয়।' }, 400)
      if (action === 'history') {
        const response = await fetch(endpoint(`/rest/v1/payment_review_log?registration_id=eq.${id}&select=previous_status,new_status,note,created_at&order=created_at.desc&limit=100`), { headers: serverHeaders })
        if (!response.ok) throw new Error()
        return json({ history: await response.json() })
      }
      const result = await fetch(endpoint(`/rest/v1/payments?registration_id=eq.${id}&select=screenshot_path`), { headers: serverHeaders })
      if (!result.ok) throw new Error()
      const [row] = await result.json() as { screenshot_path: string | null }[]
      if (!row?.screenshot_path || !/^submissions\/[a-f0-9-]{36}\/[a-f0-9]{64}\.(jpg|png|webp)$/.test(row.screenshot_path)) {
        return json({ message: 'পেমেন্টের ছবি পাওয়া যায়নি।' }, 404)
      }
      const file = await fetch(endpoint(`/storage/v1/object/authenticated/payment-evidence/${row.screenshot_path}`), { headers: serverHeaders })
      const type = file.headers.get('Content-Type') ?? ''
      if (!file.ok || !['image/jpeg','image/png','image/webp'].includes(type)) throw new Error()
      return new Response(file.body, { headers: { 'Content-Type': type, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } })
    }

    if (write && action === 'review') {
      const data = await body()
      if (!data || !Number.isSafeInteger(data.id) || Number(data.id) <= 0
        || typeof data.expected !== 'string' || !states.has(data.expected)
        || typeof data.status !== 'string' || !['verified','rejected','unverified'].includes(data.status)
        || typeof data.note !== 'string' || data.note.length > 2000
        || (data.status === 'rejected' && !data.note.trim())) {
        return json({ message: 'সিদ্ধান্ত ও মন্তব্য যাচাই করুন। প্রত্যাখ্যানের কারণ দেওয়া আবশ্যক।' }, 400)
      }
      const result = await fetch(endpoint('/rest/v1/rpc/admin_review_payment'), {
        method: 'POST', headers: serverHeaders,
        body: JSON.stringify({ p_actor: user.id, p_id: data.id, p_expected: data.expected, p_status: data.status, p_note: data.note }),
      })
      if (!result.ok) {
        const error = await result.json() as { message?: string }
        if (error.message === 'review_conflict') return json({ message: 'রেকর্ড বদলেছে। তালিকা পুনরায় লোড করুন।' }, 409)
        if (error.message === 'review_forbidden') return json({ message: 'রিভিউর অনুমতি নেই।' }, 403)
        throw new Error()
      }
      return json({ status: await result.json() })
    }
    return json({ message: 'এই সেবাটি পাওয়া যায়নি।' }, 404)
  } catch (error) {
    if (error instanceof ConfirmationServiceError) return json({ message: error.message }, 503)
    if (error instanceof CardActionError) return json({ message: error.message }, error.status)
    return json({ message: 'অ্যাডমিন সেবা এখন পাওয়া যাচ্ছে না। পরে আবার চেষ্টা করুন।' }, 503)
  }
}
