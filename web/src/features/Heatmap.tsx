import { addDays, eachDayOfInterval, endOfMonth, startOfMonth, startOfWeek, subMonths } from 'date-fns'
import { useEffect, useMemo, useRef, useState } from 'react'
import { fmtDay, fromDay, toDay, today, type DayStr } from '@/lib/dates'
import { cn } from '@/lib/cn'

const MONTHS = 12
const GAP = 3
const level = (n: number) => (n === 0 ? 0 : n === 1 ? 1 : n <= 3 ? 2 : n <= 5 ? 3 : 4)
const fill = (l: number) => (l === 0 ? 'var(--surface-2)' : `color-mix(in oklab, var(--accent) ${[0, 28, 52, 76, 100][l]}%, var(--surface))`)
const activities = (n: number) => `${n} ${n === 1 ? 'activity' : 'activities'}`

/** The last 12 months, grouped by month: one column per week, one row per weekday. Cells stretch to fill the width. */
export function Heatmap({ activity, weekStart = 1 }: { activity: Map<DayStr, number>; weekStart?: 0 | 1 }) {
  const [hover, setHover] = useState<DayStr | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  // On narrow screens start at the most recent months.
  useEffect(() => {
    scroller.current?.scrollTo({ left: scroller.current.scrollWidth })
  }, [])
  const now = today()

  const months = useMemo(() => {
    const current = startOfMonth(fromDay(now))
    return Array.from({ length: MONTHS }, (_, i) => {
      const first = subMonths(current, MONTHS - 1 - i)
      const days = eachDayOfInterval({ start: first, end: endOfMonth(first) }).map(toDay)
      // Blank cells pad the first and last week so every column starts on the same weekday.
      const lead = (first.getDay() - weekStart + 7) % 7
      const cells: (DayStr | null)[] = [...Array<null>(lead).fill(null), ...days]
      while (cells.length % 7) cells.push(null)
      return { first: days[0], columns: Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7)) }
    })
  }, [now, weekStart])

  const weekdays = useMemo(() => {
    const start = startOfWeek(fromDay(now), { weekStartsOn: weekStart })
    return Array.from({ length: 7 }, (_, i) => fmtDay(toDay(addDays(start, i)), 'EEE'))
  }, [now, weekStart])

  const total = [...activity.entries()].filter(([d]) => d >= months[0].first && d <= now).reduce((s, [, n]) => s + n, 0)
  const shown = hover ?? now

  return (
    <div>
      <div className="flex gap-2">
        <div className="flex shrink-0 flex-col pt-6 pb-1 text-[10px] leading-none text-muted" style={{ gap: GAP }} aria-hidden>
          {weekdays.map((d) => (
            <span key={d} className="flex min-h-0 flex-1 items-center">{d}</span>
          ))}
        </div>
        <div ref={scroller} className="min-w-0 flex-1 overflow-x-auto pb-1">
          <div className="flex min-w-[820px] items-start gap-2" role="grid" aria-label={`Learning activity over the last ${MONTHS} months`}>
            {months.map((m) => (
              // Width is proportional to the number of weeks, so cells are the same size in every month.
              <div key={m.first} role="rowgroup" className="min-w-0" style={{ flex: `${m.columns.length} 1 ${(m.columns.length - 1) * GAP}px` }}>
                <p className="mb-2 h-4 text-center text-xs font-semibold whitespace-nowrap">{fmtDay(m.first, 'MMM')}</p>
                <div className="flex" style={{ gap: GAP }}>
                  {m.columns.map((col, i) => (
                    <div key={i} className="flex min-w-0 flex-1 flex-col" style={{ gap: GAP }} role="row">
                      {col.map((d, j) => {
                        if (!d) return <span key={j} className="aspect-square w-full" aria-hidden />
                        const n = activity.get(d) ?? 0
                        return (
                          <button
                            key={d}
                            type="button"
                            role="gridcell"
                            disabled={d > now}
                            aria-label={`${fmtDay(d, 'MMMM d, yyyy')}: ${activities(n)}`}
                            onMouseEnter={() => setHover(d)}
                            onFocus={() => setHover(d)}
                            onMouseLeave={() => setHover(null)}
                            onBlur={() => setHover(null)}
                            className={cn('aspect-square w-full cursor-default rounded-[3px] border border-line transition-transform hover:scale-125 disabled:opacity-35 disabled:hover:scale-100', d === now && 'border-fg')}
                            style={{ background: fill(level(n)) }}
                          />
                        )
                      })}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted" aria-live="polite">
        <span>
          <span className="font-medium text-fg">{fmtDay(shown, 'EEE, MMM d')}</span> · {activities(activity.get(shown) ?? 0)}
        </span>
        <span className="flex items-center gap-1.5">
          {total} in the last {MONTHS} months · Less
          {[0, 1, 2, 3, 4].map((l) => (
            <span key={l} className="size-3 rounded-[3px]" style={{ background: fill(l) }} aria-hidden />
          ))}
          More
        </span>
      </div>
    </div>
  )
}
