import { addDaysTo, diffDays, fromDay, toDay, type DayStr } from '@/lib/dates'
import { startOfWeek, subWeeks } from 'date-fns'
import type { Plan, Review, Subject, Topic } from './types'

export type DueStatus = 'overdue' | 'due' | 'upcoming' | 'finished'

export const live = <T extends { deletedAt: number | null }>(rows: T[]): T[] => rows.filter((r) => r.deletedAt === null)

export function dueStatus(topic: Topic, today: DayStr): DueStatus {
  if (!topic.dueOn) return 'finished'
  const d = diffDays(topic.dueOn, today)
  return d < 0 ? 'overdue' : d === 0 ? 'due' : 'upcoming'
}

/** Topics that need revising now (overdue first, oldest first). */
export function dueTopics(topics: Topic[], today: DayStr): Topic[] {
  return topics
    .filter((t) => !t.archived && t.dueOn !== null && t.dueOn <= today)
    .sort((a, b) => (a.dueOn! < b.dueOn! ? -1 : a.dueOn! > b.dueOn! ? 1 : a.createdAt - b.createdAt))
}

export interface DashboardStats {
  totalTopics: number
  dueToday: number
  overdue: number
  completedToday: number
  upcoming: Topic[]
  recent: Topic[]
}

export function dashboardStats(topics: Topic[], reviews: Review[], today: DayStr): DashboardStats {
  const active = topics.filter((t) => !t.archived)
  const horizon = addDaysTo(today, 7)
  return {
    totalTopics: topics.length,
    dueToday: active.filter((t) => t.dueOn === today).length,
    overdue: active.filter((t) => t.dueOn !== null && t.dueOn < today).length,
    completedToday: reviews.filter((r) => r.on === today).length,
    upcoming: active
      .filter((t) => t.dueOn !== null && t.dueOn > today && t.dueOn <= horizon)
      .sort((a, b) => (a.dueOn! < b.dueOn! ? -1 : 1)),
    recent: [...topics].sort((a, b) => b.createdAt - a.createdAt).slice(0, 5),
  }
}

export interface SubjectProgress {
  subject: Subject
  total: number
  reviewed: number
  due: number
  overdue: number
  /** Share of this subject's reviews rated Good or Easy (null with no reviews). */
  recall: number | null
}

export function subjectProgress(subjects: Subject[], topics: Topic[], reviews: Review[], today: DayStr): SubjectProgress[] {
  return subjects.map((subject) => {
    const mine = topics.filter((t) => t.subjectId === subject.id)
    const ids = new Set(mine.map((t) => t.id))
    const revs = reviews.filter((r) => ids.has(r.topicId))
    const reviewedIds = new Set(revs.map((r) => r.topicId))
    const good = revs.filter((r) => r.rating >= 3).length
    return {
      subject,
      total: mine.length,
      reviewed: reviewedIds.size,
      due: mine.filter((t) => !t.archived && t.dueOn === today).length,
      overdue: mine.filter((t) => !t.archived && t.dueOn !== null && t.dueOn < today).length,
      recall: revs.length ? good / revs.length : null,
    }
  })
}

/** Activity per day = topics studied + revisions completed. */
export function activityByDay(topics: Topic[], reviews: Review[]): Map<DayStr, number> {
  const m = new Map<DayStr, number>()
  const bump = (d: DayStr) => m.set(d, (m.get(d) ?? 0) + 1)
  topics.forEach((t) => bump(t.studiedOn))
  reviews.forEach((r) => bump(r.on))
  return m
}

export interface Consistency {
  current: number
  longest: number
  activeLast30: number
}

export function consistency(active: Set<DayStr>, today: DayStr): Consistency {
  // Current streak survives until the end of the day: it counts from yesterday if today is still empty.
  let cursor = active.has(today) ? today : addDaysTo(today, -1)
  let current = 0
  while (active.has(cursor)) {
    current++
    cursor = addDaysTo(cursor, -1)
  }
  const days = [...active].sort()
  let longest = 0
  let run = 0
  for (let i = 0; i < days.length; i++) {
    run = i > 0 && diffDays(days[i], days[i - 1]) === 1 ? run + 1 : 1
    longest = Math.max(longest, run)
  }
  let activeLast30 = 0
  for (let i = 0; i < 30; i++) if (active.has(addDaysTo(today, -i))) activeLast30++
  return { current, longest, activeLast30 }
}

export interface WeekPoint {
  weekStart: DayStr
  reviews: number
  /** Good+Easy share, null when the week has no reviews. */
  recall: number | null
}

export function weeklyPerformance(reviews: Review[], today: DayStr, weeks = 12, weekStartsOn: 0 | 1 = 1): WeekPoint[] {
  const thisWeek = startOfWeek(fromDay(today), { weekStartsOn })
  const points: WeekPoint[] = []
  for (let i = weeks - 1; i >= 0; i--) {
    const start = toDay(subWeeks(thisWeek, i))
    const end = addDaysTo(start, 6)
    const inWeek = reviews.filter((r) => r.on >= start && r.on <= end)
    points.push({
      weekStart: start,
      reviews: inWeek.length,
      recall: inWeek.length ? inWeek.filter((r) => r.rating >= 3).length / inWeek.length : null,
    })
  }
  return points
}

export interface Overall {
  topics: number
  revisions: number
  /** Completed ÷ (completed + due + overdue). Null before anything is scheduled. */
  completionRate: number | null
  /** Revisions done on or before their scheduled day. */
  onTimeRate: number | null
  recall: number | null
}

export function overall(topics: Topic[], reviews: Review[], today: DayStr): Overall {
  const pending = topics.filter((t) => !t.archived && t.dueOn !== null && t.dueOn <= today).length
  const denom = reviews.length + pending
  const dated = reviews.filter((r) => r.scheduledOn)
  return {
    topics: topics.length,
    revisions: reviews.length,
    completionRate: denom ? reviews.length / denom : null,
    onTimeRate: dated.length ? dated.filter((r) => r.on <= r.scheduledOn!).length / dated.length : null,
    recall: reviews.length ? reviews.filter((r) => r.rating >= 3).length / reviews.length : null,
  }
}

export type AgendaKind = 'due' | 'overdue' | 'done' | 'studied' | 'upcoming'
export interface AgendaItem {
  kind: AgendaKind
  topic: Topic
  review?: Review
}

/** Everything that touches one calendar day. */
export function agendaFor(day: DayStr, today: DayStr, topics: Topic[], reviews: Review[]): AgendaItem[] {
  const byId = new Map(topics.map((t) => [t.id, t]))
  const items: AgendaItem[] = []
  for (const r of reviews) {
    const t = byId.get(r.topicId)
    if (r.on === day && t) items.push({ kind: 'done', topic: t, review: r })
  }
  for (const t of topics) {
    if (t.archived) continue
    if (t.studiedOn === day) items.push({ kind: 'studied', topic: t })
    if (t.dueOn === day) items.push({ kind: day < today ? 'overdue' : day === today ? 'due' : 'upcoming', topic: t })
    // Overdue items are also surfaced on today so nothing is hidden.
    if (day === today && t.dueOn !== null && t.dueOn < today) items.push({ kind: 'overdue', topic: t })
  }
  return items
}

export const plansFor = (day: DayStr, plans: Plan[]) => plans.filter((p) => p.date === day)
