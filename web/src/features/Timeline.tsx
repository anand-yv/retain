import { AlertTriangle, BookOpen, Check, Circle, Clock } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { diffDays, fmtDay, relativeDay, today, type DayStr } from '@/lib/dates'
import { projectedLadder } from '@/domain/scheduler'
import { RATING_LABEL, type Review, type Topic } from '@/domain/types'
import { dueStatus } from '@/domain/stats'

type Kind = 'studied' | 'done' | 'due' | 'overdue' | 'upcoming' | 'projected'
interface Node {
  key: string
  kind: Kind
  date: DayStr
  title: string
  note?: string
}

const style: Record<Kind, { ring: string; icon: ReactNode }> = {
  studied: { ring: 'bg-accent-soft text-accent', icon: <BookOpen className="size-3.5" /> },
  done: { ring: 'bg-ok-soft text-ok', icon: <Check className="size-3.5" /> },
  due: { ring: 'bg-warn-soft text-warn', icon: <Clock className="size-3.5" /> },
  overdue: { ring: 'bg-danger-soft text-danger', icon: <AlertTriangle className="size-3.5" /> },
  upcoming: { ring: 'bg-idle-soft text-idle', icon: <Circle className="size-3" /> },
  projected: { ring: 'border border-dashed border-border text-muted', icon: <Circle className="size-3" /> },
}

/** Vertical revision timeline: green done · yellow due · red overdue · grey upcoming. */
export function Timeline({ topic, reviews }: { topic: Topic; reviews: Review[] }) {
  const now = today()
  const nodes: Node[] = [{ key: 'studied', kind: 'studied', date: topic.studiedOn, title: 'Studied', note: 'Initial study' }]
  reviews.forEach((r, i) => {
    const late = r.scheduledOn ? diffDays(r.on, r.scheduledOn) : 0
    nodes.push({
      key: r.id,
      kind: 'done',
      date: r.on,
      title: `Revision ${i + 1} · ${RATING_LABEL[r.rating]}`,
      note: late > 0 ? `${late} ${late === 1 ? 'day' : 'days'} late` : late < 0 ? 'Early' : 'On time',
    })
  })
  if (topic.dueOn) {
    const s = dueStatus(topic, now)
    nodes.push({
      key: 'next',
      kind: s === 'overdue' ? 'overdue' : s === 'due' ? 'due' : 'upcoming',
      date: topic.dueOn,
      title: s === 'overdue' ? 'Overdue revision' : s === 'due' ? 'Due today' : 'Next revision',
      note: relativeDay(topic.dueOn, now),
    })
    projectedLadder(topic)
      .slice(1)
      .forEach((d, i) => nodes.push({ key: `p${i}`, kind: 'projected', date: d, title: 'Projected', note: 'If every revision goes well' }))
  } else if (topic.method === 'fixed') {
    nodes.push({ key: 'end', kind: 'done', date: reviews.at(-1)?.on ?? topic.studiedOn, title: 'Schedule complete', note: 'All revision steps are done' })
  }

  return (
    <ol className="relative space-y-0" aria-label="Revision timeline">
      {nodes.map((n, i) => (
        <li key={n.key} className="relative flex gap-3 pb-5 last:pb-0">
          {i < nodes.length - 1 && <span aria-hidden className="absolute top-7 bottom-0 left-[13px] w-px bg-border" />}
          <span className={cn('z-10 grid size-7 shrink-0 place-items-center rounded-[4px]', style[n.kind].ring)}>{style[n.kind].icon}</span>
          <div className="min-w-0 pt-0.5">
            <p className={cn('text-sm font-medium', n.kind === 'projected' && 'text-muted')}>{n.title}</p>
            <p className="text-xs text-muted">
              {fmtDay(n.date, 'EEE, MMM d, yyyy')}
              {n.note && ` · ${n.note}`}
            </p>
          </div>
        </li>
      ))}
    </ol>
  )
}
