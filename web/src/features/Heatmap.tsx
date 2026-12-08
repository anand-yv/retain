import { addDays, startOfWeek, subWeeks } from 'date-fns'
import { useEffect, useMemo, useRef, useState } from 'react'
import { fmtDay, fromDay, toDay, today, type DayStr } from '@/lib/dates'

const level = (n: number) => (n === 0 ? 0 : n === 1 ? 1 : n <= 3 ? 2 : n <= 5 ? 3 : 4)
const fill = (l: number) => (l === 0 ? 'var(--surface-2)' : `color-mix(in oklab, var(--accent) ${[0, 28, 52, 76, 100][l]}%, var(--surface))`)

/** GitHub-style activity grid: one column per week, one row per weekday. */
export function Heatmap({ activity, weeks = 52, weekStart = 1 }: { activity: Map<DayStr, number>; weeks?: number; weekStart?: 0 | 1 }) {
  const [hover, setHover] = useState<DayStr | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  // On narrow screens start at the most recent weeks.
  useEffect(() => {
    scroller.current?.scrollTo({ left: scroller.current.scrollWidth })
  }, [])
  const now = today()
  const columns = useMemo(() => {
    const first = subWeeks(startOfWeek(fromDay(now), { weekStartsOn: weekStart }), weeks - 1)
    return Array.from({ length: weeks }, (_, w) => Array.from({ length: 7 }, (_, d) => toDay(addDays(first, w * 7 + d))))
  }, [now, weeks, weekStart])
  const total = [...activity.entries()].filter(([d]) => d >= columns[0][0] && d <= now).reduce((s, [, n]) => s + n, 0)
  const shown = hover ?? now

  return (
    <div>
      <div ref={scroller} className=" overflow-x-auto pb-1">
        <div className="flex gap-[3px]" role="grid" aria-label={`Learning activity over the last ${weeks} weeks`}>
          {columns.map((col, i) => (
            <div key={i} className="flex flex-col gap-[3px]" role="row">
              {col.map((d) => {
                const n = activity.get(d) ?? 0
                const future = d > now
                return (
                  <button
                    key={d}
                    type="button"
                    role="gridcell"
                    disabled={future}
                    aria-label={`${fmtDay(d, 'MMMM d, yyyy')}: ${n} ${n === 1 ? 'activity' : 'activities'}`}
                    onMouseEnter={() => setHover(d)}
                    onFocus={() => setHover(d)}
                    onMouseLeave={() => setHover(null)}
                    onBlur={() => setHover(null)}
                    className="size-[14px] cursor-default rounded-[3px] border border-line transition-transform hover:scale-125 disabled:opacity-0"
                    style={{ background: fill(level(n)) }}
                  />
                )
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted" aria-live="polite">
        <span>
          <span className="font-medium text-fg">{fmtDay(shown, 'EEE, MMM d')}</span> · {activity.get(shown) ?? 0} {(activity.get(shown) ?? 0) === 1 ? 'activity' : 'activities'}
        </span>
        <span className="flex items-center gap-1.5">
          {total} in the last {weeks} weeks · Less
          {[0, 1, 2, 3, 4].map((l) => (
            <span key={l} className="size-3 rounded-[3px]" style={{ background: fill(l) }} aria-hidden />
          ))}
          More
        </span>
      </div>
    </div>
  )
}
