import { AlertTriangle, CheckCircle2, Clock, Hourglass, Moon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '@/ui'
import { cn } from '@/lib/cn'
import { diffDays, fmtDay, today, type DayStr } from '@/lib/dates'
import { dueStatus } from '@/domain/stats'
import type { Subject, Topic } from '@/domain/types'

export const SUBJECT_COLORS: Record<string, string> = {
  violet: '#8b5cf6',
  rose: '#f43f5e',
  amber: '#f59e0b',
  emerald: '#10b981',
  sky: '#0ea5e9',
  orange: '#f97316',
  pink: '#ec4899',
  teal: '#14b8a6',
}
export const COLOR_KEYS = Object.keys(SUBJECT_COLORS)

export function SubjectDot({ subject, className }: { subject?: Subject | null; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn('inline-block size-2.5 shrink-0 rounded-[4px]', className)}
      style={{ background: SUBJECT_COLORS[subject?.color ?? ''] ?? 'var(--idle)' }}
    />
  )
}

export function SubjectChip({ subject }: { subject?: Subject | null }) {
  if (!subject) return null
  return (
    <span className="inline-flex items-center gap-1.5 rounded-[4px] bg-surface-2 px-2.5 py-0.5 text-xs font-medium">
      <SubjectDot subject={subject} />
      {subject.name}
    </span>
  )
}

/** Status is always icon + text, never colour alone. */
export function StatusBadge({ topic, day = today() }: { topic: Topic; day?: DayStr }) {
  if (topic.archived) return <Badge tone="idle" icon={<Moon className="size-3" />}>Archived</Badge>
  const s = dueStatus(topic, day)
  if (s === 'finished') return <Badge tone="ok" icon={<CheckCircle2 className="size-3" />}>All steps done</Badge>
  const d = diffDays(topic.dueOn!, day)
  if (s === 'overdue') return <Badge tone="danger" icon={<AlertTriangle className="size-3" />}>Overdue · {-d}d</Badge>
  if (s === 'due') return <Badge tone="warn" icon={<Clock className="size-3" />}>Due today</Badge>
  return <Badge tone="idle" icon={<Hourglass className="size-3" />}>{fmtDay(topic.dueOn!, 'MMM d')}</Badge>
}

export function TopicRow({ topic, subject, trailing }: { topic: Topic; subject?: Subject | null; trailing?: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-surface/70">
      <SubjectDot subject={subject} />
      <Link to={`/topics/${topic.id}`} className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{topic.title}</p>
        {subject && <p className="truncate text-xs text-muted">{subject.name}</p>}
      </Link>
      <span className="shrink-0">{trailing ?? <StatusBadge topic={topic} />}</span>
    </div>
  )
}
