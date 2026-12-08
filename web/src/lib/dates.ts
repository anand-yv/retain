import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns'

/** A calendar day in the user's local timezone, formatted `YYYY-MM-DD`. */
export type DayStr = string

let clock: () => Date = () => new Date()
/** Test hook: freeze or shift "now". */
export function setClock(fn: (() => Date) | null) {
  clock = fn ?? (() => new Date())
}
export const now = () => clock()

export const toDay = (d: Date): DayStr => format(d, 'yyyy-MM-dd')
export const today = (): DayStr => toDay(now())
export const fromDay = (s: DayStr): Date => parseISO(s)
export const addDaysTo = (s: DayStr, n: number): DayStr => toDay(addDays(fromDay(s), n))
export const diffDays = (a: DayStr, b: DayStr): number => differenceInCalendarDays(fromDay(a), fromDay(b))
export const fmtDay = (s: DayStr, pattern = 'MMM d, yyyy') => format(fromDay(s), pattern)

export function relativeDay(s: DayStr, ref: DayStr = today()): string {
  const d = diffDays(s, ref)
  if (d === 0) return 'Today'
  if (d === 1) return 'Tomorrow'
  if (d === -1) return 'Yesterday'
  if (d > 1) return `In ${d} days`
  return `${-d} days ago`
}
