import { registrationStatus } from '../../../src/registrationWindow'
interface Env {
  SUPABASE_URL?: string
  SUPABASE_SERVICE_ROLE_KEY?: string
}

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
}

async function select<T>(env: Required<Env>, table: string, query: string): Promise<T> {
  const response = await fetch(new URL(`/rest/v1/${table}?${query}`, env.SUPABASE_URL), {
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
    },
  })
  if (!response.ok) throw new Error(`Options query failed (${response.status})`)
  return response.json() as Promise<T>
}

export async function onRequestGet({ env }: { env: Env }): Promise<Response> {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    return json({ code: 'setup_pending', message: 'রেজিস্ট্রেশন সেবা এখনো চালু হয়নি।' }, 503)
  }

  const config = {
    SUPABASE_URL: env.SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: env.SUPABASE_SERVICE_ROLE_KEY,
  }

  try {
    const [settings] = await select<Array<{ registration_open: boolean; registration_closes_at: string | null; registration_opens_at: string | null }>>(
      config, 'event_settings', 'select=registration_open,registration_closes_at,registration_opens_at&id=eq.1',
    )
    const deadline = settings?.registration_closes_at ?? null
    const opensAt = settings?.registration_opens_at ?? null
    const status = () => settings ? registrationStatus(settings) : 'closed'
    if (status() !== 'open') return json({ open: false, deadline, opensAt, status: status() })

    const [batches, pricing, paymentMethods, contributions] = await Promise.all([
      select(config, 'batches', 'select=id,passing_year&active=eq.true&order=passing_year.desc'),
      select(config, 'pricing_settings', 'select=category,registration_fee_minor,guest_fee_minor,shirt_fee_minor,available_sizes&active=eq.true&order=category.asc'),
      select(config, 'payment_methods', 'select=code,label_bn,public_payment_destination,instructions_bn&active=eq.true&order=code.asc'),
      select(config, 'contribution_options', 'select=id,label_bn,fixed_amount_minor&active=eq.true&order=id.asc'),
    ])

    if (status() !== 'open') return json({ open: false, deadline, opensAt, status: status() })
    return json({ open: true, deadline, opensAt, batches, pricing, paymentMethods, contributions })
  } catch {
    return json({ message: 'রেজিস্ট্রেশনের তথ্য এখন পাওয়া যাচ্ছে না। পরে আবার চেষ্টা করুন।' }, 503)
  }
}
