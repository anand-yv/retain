import * as Popover from '@radix-ui/react-popover'
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, startOfMonth, startOfWeek } from 'date-fns'
import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/lib/cn'
import { fmtDay, fromDay, toDay, today, type DayStr } from '@/lib/dates'

export function DatePicker({
  value,
  onChange,
  label,
  min,
  max,
  weekStart = 1,
  placeholder = 'Pick a date',
  className,
  align = 'start',
}: {
  value: DayStr | null
  onChange: (d: DayStr) => void
  label: string
  min?: DayStr
  max?: DayStr
  weekStart?: 0 | 1
  placeholder?: string
  className?: string
  align?: 'start' | 'end'
}) {
  const [open, setOpen] = useState(false)
  const [month, setMonth] = useState(() => startOfMonth(fromDay(value ?? today())))
  const days = eachDayOfInterval({
    start: startOfWeek(month, { weekStartsOn: weekStart }),
    end: endOfWeek(endOfMonth(month), { weekStartsOn: weekStart }),
  })
  const heads = eachDayOfInterval({
    start: startOfWeek(new Date(), { weekStartsOn: weekStart }),
    end: endOfWeek(new Date(), { weekStartsOn: weekStart }),
  })
  const now = today()

  return (
    <Popover.Root
      open={open}
      onOpenChange={(o) => {
        setOpen(o)
        if (o) setMonth(startOfMonth(fromDay(value ?? now)))
      }}
    >
      <Popover.Trigger
        aria-label={`${label}${value ? `: ${fmtDay(value)}` : ''}`}
        className={cn(
          'inline-flex h-10 w-full cursor-pointer items-center gap-2 rounded-xl border border-border bg-surface px-3 text-sm',
          'transition-colors focus:outline-none focus:',
          value ? 'text-fg' : 'text-muted/70',
          className,
        )}
      >
        <CalendarDays className="size-4 text-muted" />
        {value ? fmtDay(value) : placeholder}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align={align}
          sideOffset={6}
          className="anim-pop z-[70] w-72 rounded-xl border border-border bg-surface p-3 shadow-pop"
        >
          <div className="mb-2 flex items-center justify-between">
            <button type="button" aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))} className="grid size-8 cursor-pointer place-items-center rounded-xl text-muted hover:bg-surface-2">
              <ChevronLeft className="size-4" />
            </button>
            <span className="text-sm font-semibold" aria-live="polite">{format(month, 'MMMM yyyy')}</span>
            <button type="button" aria-label="Next month" onClick={() => setMonth(addMonths(month, 1))} className="grid size-8 cursor-pointer place-items-center rounded-xl text-muted hover:bg-surface-2">
              <ChevronRight className="size-4" />
            </button>
          </div>
          <div className="grid grid-cols-7 text-center text-[11px] font-medium text-muted">
            {heads.map((h) => (
              <span key={h.toISOString()} className="py-1">{format(h, 'EEEEEE')}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-y-0.5">
            {days.map((d) => {
              const s = toDay(d)
              const disabled = (min && s < min) || (max && s > max)
              const selected = s === value
              return (
                <button
                  key={s}
                  type="button"
                  disabled={!!disabled}
                  aria-label={fmtDay(s, 'EEEE, MMMM d, yyyy')}
                  aria-pressed={selected}
                  onClick={() => {
                    onChange(s)
                    setOpen(false)
                  }}
                  className={cn(
                    'mx-auto grid size-9 cursor-pointer place-items-center rounded-full text-[13px] tabular-nums transition-colors',
                    !isSameMonth(d, month) && 'text-muted/40',
                    selected ? 'bg-accent font-semibold text-accent-fg' : 'hover:bg-accent-soft',
                    s === now && !selected && 'font-semibold text-accent ring-1 ring-accent/40',
                    disabled && 'cursor-not-allowed opacity-30 hover:bg-transparent',
                  )}
                >
                  {d.getDate()}
                </button>
              )
            })}
          </div>
          <div className="mt-2 flex justify-between border-t border-line pt-2">
            <button
              type="button"
              onClick={() => {
                onChange(now)
                setOpen(false)
              }}
              className="cursor-pointer rounded-xl px-2 py-1 text-xs font-medium text-accent hover:bg-accent-soft"
            >
              Today
            </button>
            <Popover.Close className="grid size-7 cursor-pointer place-items-center rounded-xl text-muted hover:bg-surface-2" aria-label="Close date picker">
              <X className="size-4" />
            </Popover.Close>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
