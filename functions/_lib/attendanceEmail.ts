import { jubileeEmail } from './jubileeEmail'
export type GateResult = {
  attendanceId: number
  registrationCode: string
  name: string
  email: string
  emailSent: boolean
  checkedInAt: string
  created: boolean
  isGuest?: boolean
}

const date = new Intl.DateTimeFormat('bn-BD', {
  dateStyle: 'full', timeStyle: 'short', timeZone: 'Asia/Dhaka',
})

export async function sendAttendanceEmail(
  entry: GateResult,
  env: { RESEND_API_KEY?: string; RESEND_FROM_EMAIL?: string },
  recordSent: () => Promise<Response>,
) {
  if (entry.emailSent) return 'sent'
  if (!env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL) return 'unconfigured'
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      signal: AbortSignal.timeout(5000),
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': `jubilee-attendance/${entry.attendanceId}`,
      },
      body: JSON.stringify({
        from: env.RESEND_FROM_EMAIL,
        to: [entry.email],
        ...attendanceMessage(entry),
      }),
    })
    if (!response.ok || !(await response.json() as { id?: string }).id) return 'failed'
    if (!(await recordSent()).ok) return 'failed'
    return 'sent'
  } catch {
    return 'failed'
  }
}
function attendanceMessage(entry: GateResult) {
  const heading = entry.isGuest ? 'অতিথির চেক-ইন সম্পন্ন' : 'আপনার চেক-ইন সম্পন্ন'
  return jubileeEmail({
    subject: 'রজতজয়ন্তী ২০২৭ · ' + heading,
    heading,
    intro: entry.isGuest ? 'আপনার নিবন্ধিত অতিথির উপস্থিতি নথিভুক্ত হয়েছে।' : 'স্বাগতম, ' + entry.name + '! আপনার উপস্থিতি নথিভুক্ত হয়েছে।',
    details: [
      [entry.isGuest ? 'অতিথির নাম' : 'অংশগ্রহণকারীর নাম', entry.name],
      ['রেজিস্ট্রেশন আইডি', entry.registrationCode],
      ['চেক-ইনের সময় (বাংলাদেশ)', date.format(new Date(entry.checkedInAt))],
      ['অনুষ্ঠানের স্থান', 'চর ফকিরা উচ্চ বিদ্যালয় মাঠ'],
    ],
  })
}
