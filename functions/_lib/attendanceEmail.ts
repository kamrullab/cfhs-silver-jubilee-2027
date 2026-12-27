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
        subject: 'রজতজয়ন্তী ২০২৭ · আপনার চেক-ইন নিশ্চিত হয়েছে',
        text: [
          `স্বাগতম, ${entry.name}!`,
          entry.isGuest ? 'আপনার নিবন্ধিত অতিথির উপস্থিতি নথিভুক্ত হয়েছে।'
            : 'চর ফকিরা উচ্চ বিদ্যালয় রজতজয়ন্তী ২০২৭-এ আপনার উপস্থিতি নথিভুক্ত হয়েছে।',
          `রেজিস্ট্রেশন কোড: ${entry.registrationCode}`,
          `চেক-ইনের তারিখ ও সময়: ${date.format(new Date(entry.checkedInAt))} (বাংলাদেশ সময়)`,
          'ভেন্যু: চর ফকিরা উচ্চ বিদ্যালয় মাঠ',
          'রজতজয়ন্তী উদযাপন কমিটি',
        ].join('\n'),
      }),
    })
    if (!response.ok || !(await response.json() as { id?: string }).id) return 'failed'
    if (!(await recordSent()).ok) return 'failed'
    return 'sent'
  } catch {
    return 'failed'
  }
}
