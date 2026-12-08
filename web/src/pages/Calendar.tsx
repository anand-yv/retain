import { addMonths, addWeeks, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, startOfMonth, startOfWeek } from 'date-fns'
import { AlertTriangle, Check, ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { usePlans, useReviews, useSettings, useSubjects, useTopics } from '@/db/hooks'
import { addPlan, deletePlan, togglePlan } from '@/db/repo'
import { useToday } from '@/features/hooks'
import { agendaFor, plansFor, type AgendaItem, type AgendaKind } from '@/domain/stats'
import type { Topic } from '@/domain/types'
import { cn } from '@/lib/cn'
import { fmtDay, fromDay, toDay, type DayStr } from '@/lib/dates'
import { Badge, Button, IconButton, PageHeader, PageLoader, Segmented, Select, SidePanel, TextInput } from '@/ui'

const kindStyle: Record<AgendaKind, { dot: string; chip: string; label: string }> = {
  done: { dot: 'bg-ok', chip: 'bg-ok-soft text-ok', label: 'Completed' },
  due: { dot: 'bg-warn', chip: 'bg-warn-soft text-warn', label: 'Due today' },
  overdue: { dot: 'bg-danger', chip: 'bg-danger-soft text-danger', label: 'Overdue' },
  upcoming: { dot: 'bg-idle', chip: 'bg-idle-soft text-idle', label: 'Scheduled' },
  studied: { dot: 'bg-accent', chip: 'bg-accent-soft text-accent', label: 'Studied' },
}
const ORDER: AgendaKind[] = ['overdue', 'due', 'done', 'studied', 'upcoming']

export function CalendarPage() {
  const topics = useTopics()
  const reviews = useReviews()
  const plans = usePlans()
  const subjects = useSubjects()
  const settings = useSettings()
  const today = useToday()
  const [view, setView] = useState<'month' | 'week'>('month')
  const [cursor, setCursor] = useState(() => fromDay(today))
  const [subject, setSubject] = useState('all')
  const [selected, setSelected] = useState<DayStr | null>(null)

  const filtered = useMemo(() => {
    if (!topics || !reviews) return null
    const ts = subject === 'all' ? topics : topics.filter((t) => t.subjectId === subject)
    const ids = new Set(ts.map((t) => t.id))
    return { topics: ts, reviews: reviews.filter((r) => ids.has(r.topicId)) }
  }, [topics, reviews, subject])

  if (!filtered || !plans || !subjects || !settings) return <PageLoader />
  const ws = settings.weekStart

  const range =
    view === 'month'
      ? { start: startOfWeek(startOfMonth(cursor), { weekStartsOn: ws }), end: endOfWeek(endOfMonth(cursor), { weekStartsOn: ws }) }
      : { start: startOfWeek(cursor, { weekStartsOn: ws }), end: endOfWeek(cursor, { weekStartsOn: ws }) }
  const days = eachDayOfInterval(range).map(toDay)
  const heads = days.slice(0, 7)
  const step = (dir: 1 | -1) => setCursor((c) => (view === 'month' ? addMonths(c, dir) : addWeeks(c, dir)))
  const overdue = filtered.topics.filter((t) => !t.archived && t.dueOn !== null && t.dueOn < today)
  const title = view === 'month' ? format(cursor, 'MMMM yyyy') : `${format(range.start, 'MMM d')} – ${format(range.end, 'MMM d, yyyy')}`

  return (
    <>
      <PageHeader title="Calendar" subtitle="What's due, what you've done, and what you plan to do." />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1">
          <IconButton label="Previous" variant="secondary" onClick={() => step(-1)}><ChevronLeft className="size-4" /></IconButton>
          <IconButton label="Next" variant="secondary" onClick={() => step(1)}><ChevronRight className="size-4" /></IconButton>
          <Button onClick={() => setCursor(fromDay(today))}>Today</Button>
        </div>
        <h2 className="min-w-40 flex-1 text-lg font-semibold" aria-live="polite">{title}</h2>
        <div className="w-44">
          <Select label="Filter by subject" value={subject} onChange={setSubject} options={[{ value: 'all', label: 'All subjects' }, ...subjects.map((s) => ({ value: s.id, label: s.name }))]} />
        </div>
        <Segmented label="Calendar view" value={view} onChange={setView} options={[{ value: 'month', label: 'Month' }, { value: 'week', label: 'Week' }]} />
      </div>

      {overdue.length > 0 && (
        <button type="button" onClick={() => setSelected(today)} className="mb-4 flex w-full cursor-pointer items-center gap-2 rounded-xl bg-danger-soft px-4 py-3 text-left text-sm font-medium text-danger">
          <AlertTriangle className="size-4" /> {overdue.length} overdue {overdue.length === 1 ? 'topic' : 'topics'} — open today to catch up
        </button>
      )}

      <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-card">
        <div className="grid grid-cols-7 border-b border-border bg-surface-2 text-center text-xs font-medium text-muted">
          {heads.map((d) => <div key={d} className="py-2">{fmtDay(d, 'EEE')}</div>)}
        </div>
        <div className="grid grid-cols-7">
          {days.map((d) => {
            const items = agendaFor(d, today, filtered.topics, filtered.reviews)
            const dayPlans = plansFor(d, plans)
            const inMonth = view === 'week' || isSameMonth(fromDay(d), cursor)
            return (
              <button
                key={d}
                type="button"
                onClick={() => setSelected(d)}
                aria-label={`${fmtDay(d, 'EEEE, MMMM d')}: ${items.length} items${dayPlans.length ? `, ${dayPlans.length} planned` : ''}`}
                className={cn(
                  'flex cursor-pointer flex-col items-stretch gap-1 border-r border-b border-line p-1.5 text-left transition-colors hover:bg-accent-soft/50 sm:p-2',
                  view === 'month' ? 'min-h-[76px] sm:min-h-28' : 'min-h-40',
                  !inMonth && 'bg-surface-2/50 text-muted/60',
                )}
              >
                <span className={cn('grid size-7 place-items-center self-start rounded-[4px] text-[13px] font-medium tabular-nums', d === today && 'border border-border bg-accent text-accent-fg')}>{fromDay(d).getDate()}</span>
                {view === 'month' ? <Summary items={items} plans={dayPlans.length} /> : <Pills items={items} plans={dayPlans.map((p) => p.title)} />}
              </button>
            )
          })}
        </div>
      </div>

      <Legend />
      <DayPanel day={selected} onClose={() => setSelected(null)} topics={filtered.topics} reviews={filtered.reviews} today={today} />
    </>
  )
}

function Summary({ items, plans }: { items: AgendaItem[]; plans: number }) {
  const counts = new Map<AgendaKind, number>()
  items.forEach((i) => counts.set(i.kind, (counts.get(i.kind) ?? 0) + 1))
  return (
    <div className="flex flex-wrap gap-1">
      {ORDER.filter((k) => counts.has(k)).map((k) => (
        <span key={k} className={cn('inline-flex items-center gap-1 rounded-xl px-1.5 py-0.5 text-[11px] font-semibold tabular-nums', kindStyle[k].chip)}>
          <span className={cn('size-1.5 rounded-[4px]', kindStyle[k].dot)} aria-hidden />
          {counts.get(k)}
        </span>
      ))}
      {plans > 0 && <span className="inline-flex items-center rounded-xl bg-surface-2 px-1.5 py-0.5 text-[11px] font-semibold text-muted">✎ {plans}</span>}
    </div>
  )
}

function Pills({ items, plans }: { items: AgendaItem[]; plans: string[] }) {
  const sorted = [...items].sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind))
  return (
    <div className="space-y-1">
      {sorted.slice(0, 6).map((i, n) => (
        <div key={n} className={cn('truncate rounded-xl px-1.5 py-1 text-[11px] font-medium', kindStyle[i.kind].chip)}>{i.topic.title}</div>
      ))}
      {plans.slice(0, 2).map((p, n) => <div key={`p${n}`} className="truncate rounded-xl bg-surface-2 px-1.5 py-1 text-[11px] text-muted">✎ {p}</div>)}
      {sorted.length > 6 && <div className="px-1 text-[11px] text-muted">+{sorted.length - 6} more</div>}
    </div>
  )
}

function Legend() {
  return (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      {ORDER.map((k) => <li key={k} className="flex items-center gap-1.5"><span className={cn('size-2.5 rounded-[4px]', kindStyle[k].dot)} />{kindStyle[k].label}</li>)}
    </ul>
  )
}

function DayPanel({ day, onClose, topics, reviews, today }: { day: DayStr | null; onClose: () => void; topics: Topic[]; reviews: import('@/domain/types').Review[]; today: DayStr }) {
  const plans = usePlans()
  const navigate = useNavigate()
  const [draft, setDraft] = useState('')
  if (!day) return <SidePanel open={false} onOpenChange={onClose} title="Day">{null}</SidePanel>

  const items = agendaFor(day, today, topics, reviews)
  const dayPlans = plansFor(day, plans ?? [])
  const add = async () => {
    if (!draft.trim()) return
    await addPlan(day, draft)
    setDraft('')
  }

  return (
    <SidePanel open onOpenChange={(o) => !o && onClose()} title={fmtDay(day, 'EEEE, MMM d')} description={day === today ? 'Today' : day < today ? 'Past' : 'Upcoming'}>
      <section className="mb-6">
        <h3 className="mb-2 text-sm font-semibold">Plan for the day</h3>
        <form className="mb-2 flex gap-2" onSubmit={(e) => (e.preventDefault(), void add())}>
          <TextInput aria-label="Add a plan" value={draft} maxLength={120} onChange={(e) => setDraft(e.target.value)} placeholder="e.g. Read chapter 4" />
          <Button type="submit" variant="soft" icon={<Plus className="size-4" />} disabled={!draft.trim()}>Add</Button>
        </form>
        {dayPlans.length === 0 ? <p className="text-sm text-muted">Nothing planned yet.</p> : (
          <ul className="space-y-1">
            {dayPlans.map((p) => (
              <li key={p.id} className="group flex items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-surface-2">
                <button type="button" role="checkbox" aria-checked={p.done} aria-label={`Mark “${p.title}” ${p.done ? 'not done' : 'done'}`} onClick={() => void togglePlan(p.id, !p.done)} className={cn('grid size-5 shrink-0 cursor-pointer place-items-center rounded-xl border', p.done ? 'border-ok bg-ok text-white' : 'border-border')}>
                  {p.done && <Check className="size-3.5" />}
                </button>
                <span className={cn('flex-1 text-sm', p.done && 'text-muted line-through')}>{p.title}</span>
                <IconButton label={`Delete plan ${p.title}`} className="size-7 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100" onClick={() => void deletePlan(p.id)}><Trash2 className="size-3.5" /></IconButton>
              </li>
            ))}
          </ul>
        )}
      </section>

      {ORDER.map((k) => {
        const list = items.filter((i) => i.kind === k)
        if (!list.length) return null
        return (
          <section key={k} className="mb-5">
            <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold"><span className={cn('size-2.5 rounded-[4px]', kindStyle[k].dot)} />{kindStyle[k].label} <Badge tone="idle">{list.length}</Badge></h3>
            <ul className="space-y-1">
              {list.map((i, n) => (
                <li key={n} className="flex items-center justify-between gap-2 rounded-xl px-2 py-2 hover:bg-surface-2">
                  <Link to={`/topics/${i.topic.id}`} className="min-w-0 flex-1 truncate text-sm font-medium">{i.topic.title}</Link>
                  {(k === 'due' || k === 'overdue') && <Button size="sm" variant="soft" onClick={() => navigate(`/revise?topic=${i.topic.id}`)}>Revise</Button>}
                </li>
              ))}
            </ul>
          </section>
        )
      })}
      {items.length === 0 && dayPlans.length === 0 && <p className="text-sm text-muted">Nothing happening on this day.</p>}
    </SidePanel>
  )
}

