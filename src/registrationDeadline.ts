import { useEffect, useState } from 'react'

const dhakaDeadline = new Intl.DateTimeFormat('bn-BD', {
  timeZone: 'Asia/Dhaka', dateStyle: 'long', timeStyle: 'short', hourCycle: 'h23',
})

export function formatRegistrationDeadline(deadline: string) {
  return dhakaDeadline.format(new Date(deadline))
}

export function useDeadlinePassed(deadline?: string | null) {
  const [, tick] = useState(0)
  useEffect(() => {
    if (!deadline) return
    let timer: number
    const schedule = () => {
      const remaining = Date.parse(deadline) - Date.now()
      if (remaining > 0) timer = window.setTimeout(schedule, Math.min(remaining, 2_147_000_000))
      else tick(value => value + 1)
    }
    schedule()
    return () => window.clearTimeout(timer)
  }, [deadline])
  return Boolean(deadline && Date.now() >= Date.parse(deadline))
}
