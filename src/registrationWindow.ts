export type RegistrationSchedule = {
  registration_open: boolean
  registration_opens_at?: string | null
  registration_closes_at?: string | null
}

export function registrationStatus(schedule: RegistrationSchedule, now = Date.now()) {
  if (schedule.registration_closes_at && now >= Date.parse(schedule.registration_closes_at)) return 'ended'
  if (!schedule.registration_open) return 'closed'
  if (schedule.registration_opens_at && now < Date.parse(schedule.registration_opens_at)) return 'scheduled'
  return 'open'
}
