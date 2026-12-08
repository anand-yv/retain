import { CalendarCheck, Check, CircleCheck, Play } from 'lucide-react'
import { addDays, endOfWeek, format, startOfWeek } from 'date-fns'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useReviews, useSettings, useSubjects, useTopics } from '@/db/hooks'
import { completeReview } from '@/db/repo'
import { SubjectChip } from '@/features/common'
import { useScheduler, useToday } from '@/features/hooks'
import { RATING_LABEL, type Review, type Topic } from '@/domain/types'
import { cn } from '@/lib/cn'
import { addDaysTo, diffDays, fmtDay, fromDay, toDay, type DayStr } from '@/lib/dates'
import { Badge, Button, Card, EmptyState, PageHeader, PageLoader, ProgressBar, Segmented, tintChip, useToast, type Tint } from '@/ui'

type Range = '14' | '28' | '90'
const RANGES = [
  { value: '14' as Range, label: '2 weeks' },
  { value: '28' as Range, label: '4 weeks' },
  { value: '90' as Range, label: '3 months' },
]

type Seg = { kind: 'day'; day: DayStr; rows: Row[] } | { kind: 'free'; days: DayStr[] }
type Row = { topic: Topic; state: 'done' | 'overdue' | 'due' | 'upcoming'; review?: Review }

const dayName = (day: DayStr, today: DayStr) => {
  const d = diffDays(day, today)
  return d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : fmtDay(day, 'EEEE')
}

/** Date-wise plan: every week, every day, and exactly which topics to revise on it. */
export function SchedulePage() {
  const topics = useTopics()
  const reviews = useReviews()
  const subjects = useSubjects()
  const settings = useSettings()
  const scheduler = useScheduler()
  const today = useToday()
  const toast = useToast()
  const [range, setRange] = useState<Range>('28')
  const [busy, setBusy] = useState(false)

  const model = useMemo(() => {
    if (!topics || !reviews || !settings) return null
    const byId = new Map(topics.map((t) => [t.id, t]))
    const doneToday = new Map<string, Review>()
    for (const r of reviews) if (r.on === today) doneToday.set(r.topicId, r)
    const end = addDaysTo(today, Number(range) - 1)

    const byDay = new Map<DayStr, Row[]>()
    const push = (d: DayStr, row: Row) => byDay.set(d, [...(byDay.get(d) ?? []), row])
    for (const [id, review] of doneToday) {
      const topic = byId.get(id)
      if (topic) push(today, { topic, state: 'done', review })
    }
    const overdue: Row[] = []
    for (const t of topics) {
      if (t.archived || !t.dueOn || doneToday.has(t.id)) continue
      if (t.dueOn < today) overdue.push({ topic: t, state: 'overdue' })
      else if (t.dueOn === today) push(today, { topic: t, state: 'due' })
      else if (t.dueOn <= end) push(t.dueOn, { topic: t, state: 'upcoming' })
    }

    // Group the days of the range into weeks.
    const weekStartsOn = settings.weekStart
    const weeks: { start: Date; end: Date; segments: Seg[]; count: number }[] = []
    let cursor = startOfWeek(fromDay(today), { weekStartsOn })
    while (toDay(cursor) <= end) {
      const days = Array.from({ length: 7 }, (_, i) => toDay(addDays(cursor, i)))
        .filter((d) => d >= today && d <= end)
        .map((day) => ({ day, rows: byDay.get(day) ?? [] }))
      const segments: Seg[] = []
      for (const d of days) {
        const last = segments[segments.length - 1]
        if (d.rows.length > 0) segments.push({ kind: 'day', day: d.day, rows: d.rows })
        else if (last?.kind === 'free') last.days.push(d.day)
        else segments.push({ kind: 'free', days: [d.day] })
      }
      weeks.push({ start: cursor, end: endOfWeek(cursor, { weekStartsOn }), segments, count: days.reduce((s, d) => s + d.rows.filter((r) => r.state !== 'done').length, 0) })
      cursor = addDays(cursor, 7)
    }
    const flat = weeks.flatMap((w) => w.segments).flatMap((g) => (g.kind === 'day' ? [g] : []))
    const pendingOn = (pred: (d: DayStr) => boolean) => flat.filter((g) => pred(g.day)).reduce((n, g) => n + g.rows.filter((r) => r.state !== 'done').length, 0)
    const todayRows = flat.find((g) => g.day === today)?.rows ?? []
    const stats = {
      overdue: overdue.length,
      today: todayRows.filter((r) => r.state !== 'done').length,
      todayDone: todayRows.filter((r) => r.state === 'done').length,
      week: pendingOn((d) => d > today && d <= addDaysTo(today, 7)),
      later: pendingOn((d) => d > addDaysTo(today, 7)),
    }
    return { overdue, weeks, stats, totalPending: overdue.length + weeks.reduce((s, w) => s + w.count, 0) }
  }, [topics, reviews, settings, today, range])

  const mark = async (id: string) => {
    if (busy) return
    setBusy(true)
    try {
      await completeReview(id, 3, scheduler)
      toast({ tone: 'success', title: 'Marked as revised' })
    } catch (e) {
      toast({ tone: 'error', title: 'Could not save that', description: e instanceof Error ? e.message : undefined })
    } finally {
      setBusy(false)
    }
  }

  if (!model || !subjects) return <PageLoader />
  const subjectById = new Map(subjects.map((s) => [s.id, s]))
  const rowEl = ({ topic, state, review }: Row) => (
    <li key={`${topic.id}-${state}`} className={cn('flex items-center gap-3 px-4 py-2.5', state === 'done' && 'bg-ok-soft/40', state === 'overdue' && 'bg-danger-soft/40')}>
      {state === 'done' ? (
        <CircleCheck className="size-5 shrink-0 text-ok" aria-label="Revised" />
      ) : state === 'upcoming' ? (
        <span className="size-5 shrink-0 rounded-[4px] border-2 border-dashed border-border" aria-label="Scheduled" />
      ) : (
        <button
          type="button"
          disabled={busy}
          aria-label={`Mark ${topic.title} as revised`}
          title="Mark as revised"
          onClick={() => void mark(topic.id)}
          className="grid size-5 shrink-0 cursor-pointer place-items-center rounded-[4px] border-2 border-border bg-surface text-transparent transition-colors hover:border-ok hover:bg-ok-soft hover:text-ok disabled:opacity-50"
        >
          <Check className="size-3.5" />
        </button>
      )}
      <Link to={`/topics/${topic.id}`} className={cn('min-w-0 flex-1 truncate text-sm font-semibold hover:underline', state === 'done' && 'text-muted line-through')}>{topic.title}</Link>
      <span className="hidden sm:block"><SubjectChip subject={subjectById.get(topic.subjectId)} /></span>
      <span className="flex w-24 justify-end">
        {state === 'done' && review && <Badge tone="ok">{RATING_LABEL[review.rating]}</Badge>}
        {state === 'overdue' && <Badge tone="danger">{diffDays(today, topic.dueOn!)}d late</Badge>}
        {state === 'due' && <Badge tone="warn">Due today</Badge>}
      </span>
    </li>
  )

  const total = model.stats.today + model.stats.todayDone
  const pct = total ? model.stats.todayDone / total : 0
  // Workload per day for the bar chart (next 14 days at most).
  const load = Array.from({ length: Math.min(Number(range), 14) }, (_, i) => {
    const day = addDaysTo(today, i)
    const seg = model.weeks.flatMap((w) => w.segments).find((g) => g.kind === 'day' && g.day === day)
    const n = seg && seg.kind === 'day' ? seg.rows.filter((r) => r.state !== 'done').length : 0
    return { day, n: n + (i === 0 ? model.stats.overdue : 0) }
  })
  const peak = Math.max(1, ...load.map((l) => l.n))
  const jump = (day: DayStr) => document.getElementById(`day-${day}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })

  return (
    <>
      <PageHeader
        title="Schedule"
        subtitle="Every revision, day by day. Tick a topic once you've revised it."
        actions={<Segmented label="Time range" value={range} onChange={setRange} options={RANGES} />}
      />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat tint="danger" label="Overdue" value={model.stats.overdue} />
        <Stat tint="warn" label="Due today" value={model.stats.today} hint={model.stats.todayDone > 0 ? `${model.stats.todayDone} done` : undefined} />
        <Stat tint="accent" label="Next 7 days" value={model.stats.week} />
        <Stat tint="idle" label="Later" value={model.stats.later} />
      </div>

      {topics!.length === 0 ? (
        <EmptyState icon={<CalendarCheck className="size-6" />} title="Nothing scheduled yet" description="Log a topic and its revision dates will appear here, day by day." action={<Link to="/topics"><Button variant="primary">Go to topics</Button></Link>} />
      ) : (
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0 space-y-8">
            {model.overdue.length > 0 && (
              <section aria-label="Overdue">
                <h2 className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wide text-danger uppercase"><span className="size-2 rounded-[2px] bg-danger" />Overdue · catch up first</h2>
                <Card className="!border-danger/40 !p-0"><ul className="divide-y divide-line">{model.overdue.map(rowEl)}</ul></Card>
              </section>
            )}

            {model.weeks.map((w, wi) => {
              const label = wi === 0 ? 'This week' : wi === 1 ? 'Next week' : `Week of ${format(w.start, 'MMM d')}`
              const empty = w.segments.every((g) => g.kind === 'free')
              return (
                <section key={w.start.toISOString()} aria-label={label}>
                  <div className="mb-3 flex items-center gap-3">
                    <h2 className="text-sm font-bold tracking-wide uppercase">{label}</h2>
                    <span className="text-xs text-muted">{format(w.start, 'MMM d')} – {format(w.end, 'MMM d')}</span>
                    <span className="h-px flex-1 bg-line" />
                    <Badge tone={w.count > 0 ? 'accent' : 'idle'}>{w.count} to revise</Badge>
                  </div>
                  {empty ? (
                    <p className="rounded-md border border-dashed border-border px-4 py-3 text-sm text-muted">Nothing scheduled — a free week.</p>
                  ) : (
                    <ol className="relative space-y-3 before:absolute before:top-2 before:bottom-2 before:left-[27px] before:w-px before:bg-line">
                      {w.segments.map((seg) =>
                        seg.kind === 'free' ? (
                          <li key={seg.days[0]} className="relative flex items-center gap-4 text-xs text-muted">
                            <span className="z-10 grid w-14 place-items-center"><span className="size-1.5 rounded-full bg-border" /></span>
                            {seg.days.length === 1 ? fmtDay(seg.days[0], 'EEE, MMM d') : `${fmtDay(seg.days[0], 'EEE d')} – ${fmtDay(seg.days[seg.days.length - 1], 'EEE d MMM')}`} · free
                          </li>
                        ) : (
                          <li key={seg.day} id={`day-${seg.day}`} className="relative flex scroll-mt-24 gap-4">
                            <div className={cn('z-10 grid h-14 w-14 shrink-0 place-items-center rounded-md border text-center leading-none', seg.day === today ? 'border-primary bg-primary text-primary-fg' : 'border-border bg-surface')}>
                              <span>
                                <span className="block text-[10px] font-bold tracking-wider uppercase opacity-70">{fmtDay(seg.day, 'EEE')}</span>
                                <span className="mt-0.5 block text-xl font-extrabold tabular-nums">{fmtDay(seg.day, 'd')}</span>
                              </span>
                            </div>
                            <Card className={cn('min-w-0 flex-1 !p-0', seg.day === today && 'border-primary')}>
                              <div className="flex items-center justify-between border-b border-line px-4 py-2">
                                <p className="text-sm font-semibold">{dayName(seg.day, today)} <span className="font-normal text-muted">· {fmtDay(seg.day, 'MMM d')}</span></p>
                                <span className="text-xs text-muted">{seg.rows.length} {seg.rows.length === 1 ? 'topic' : 'topics'}</span>
                              </div>
                              <ul className="divide-y divide-line">{seg.rows.map(rowEl)}</ul>
                            </Card>
                          </li>
                        ),
                      )}
                    </ol>
                  )}
                </section>
              )
            })}
          </div>

          <aside className="space-y-6 xl:sticky xl:top-20">
            <Card>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-semibold">Today</h2>
                <span className="text-sm text-muted tabular-nums">{model.stats.todayDone}/{total} done</span>
              </div>
              <ProgressBar label="Today's progress" value={pct} tone={total > 0 && pct === 1 ? 'ok' : 'accent'} />
              <p className="mt-3 text-sm text-muted">
                {total === 0 ? 'Nothing due today.' : model.stats.today === 0 ? 'All done for today — nice work.' : `${model.stats.today} left to revise${model.stats.overdue ? ` plus ${model.stats.overdue} overdue` : ''}.`}
              </p>
              {model.stats.today + model.stats.overdue > 0 && (
                <Link to="/revise"><Button variant="primary" className="mt-4 w-full" icon={<Play className="size-4" />}>Start revising</Button></Link>
              )}
            </Card>

            <Card>
              <h2 className="font-semibold">Workload</h2>
              <p className="mb-4 text-xs text-muted">Revisions per day · click a bar to jump</p>
              <div className="flex h-28 items-end gap-1" role="list" aria-label="Revisions per day">
                {load.map(({ day, n }) => (
                  <button
                    key={day}
                    type="button"
                    role="listitem"
                    onClick={() => jump(day)}
                    aria-label={`${fmtDay(day, 'EEE, MMM d')}: ${n} to revise`}
                    title={`${fmtDay(day, 'EEE, MMM d')} · ${n}`}
                    className="group flex h-full min-w-0 flex-1 cursor-pointer flex-col items-center justify-end gap-1"
                  >
                    <span className="text-[10px] font-bold tabular-nums opacity-0 group-hover:opacity-100">{n}</span>
                    <span className={cn('w-full rounded-t-[3px]', day === today ? 'bg-primary' : n > 0 ? 'bg-accent' : 'bg-surface-2')} style={{ height: `${Math.max(n ? 14 : 4, (n / peak) * 80)}%` }} />
                  </button>
                ))}
              </div>
              <div className="mt-1.5 flex gap-1 text-[10px] text-muted">
                {load.map(({ day }) => <span key={day} className="min-w-0 flex-1 text-center">{fmtDay(day, 'EEEEE')}</span>)}
              </div>
            </Card>
          </aside>
        </div>
      )}
    </>
  )
}

function Stat({ tint, label, value, hint }: { tint: Tint; label: string; value: number; hint?: string }) {
  return (
    <Card className="flex items-center gap-4 !p-4">
      <div className={cn('grid size-11 shrink-0 place-items-center rounded-md text-xl font-extrabold tabular-nums', tintChip[tint])}>{value}</div>
      <div>
        <p className="text-sm font-semibold">{label}</p>
        {hint && <p className="text-xs text-muted">{hint}</p>}
      </div>
    </Card>
  )
}
