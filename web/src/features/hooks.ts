import { useEffect, useState } from 'react'
import { loadScheduler, type Scheduler } from '@/domain/scheduler'
import { useSettings } from '@/db/hooks'
import { today as todayStr } from '@/lib/dates'

/** FSRS scheduler configured with the user's retention target (null until loaded). */
export function useScheduler(): Scheduler | null {
  const settings = useSettings()
  const retention = settings?.desiredRetention
  const [scheduler, setScheduler] = useState<Scheduler | null>(null)
  useEffect(() => {
    if (retention === undefined) return
    let alive = true
    void loadScheduler(retention).then((s) => alive && setScheduler(s))
    return () => {
      alive = false
    }
  }, [retention])
  return scheduler
}

/** Re-renders at midnight so "today" never goes stale in a long-lived tab. */
export function useToday(): string {
  const [day, setDay] = useState(() => new Date().toDateString())
  useEffect(() => {
    const id = setInterval(() => {
      const d = new Date().toDateString()
      setDay((prev) => (prev === d ? prev : d))
    }, 30_000)
    return () => clearInterval(id)
  }, [])
  // `day` only exists to trigger renders; the real value comes from the clock helper.
  void day
  return todayStr()
}
