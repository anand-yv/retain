import { db } from './db'
import { notifyLocalChange } from './events'
import { newId } from '@/lib/id'
import { now, today, toDay, type DayStr } from '@/lib/dates'
import {
  applyReview,
  initSchedule,
  normalizeIntervals,
  type Scheduler,
} from '@/domain/scheduler'
import {
  DEFAULT_INTERVALS,
  SETTINGS_ID,
  type Method,
  type Plan,
  type Rating,
  type Review,
  type Settings,
  type Subject,
  type Topic,
} from '@/domain/types'

const stamp = () => ({ updatedAt: Date.now(), dirty: 1 as const })

export function defaultSettings(): Settings {
  return {
    id: SETTINGS_ID,
    defaultMethod: 'fsrs',
    defaultIntervals: DEFAULT_INTERVALS,
    desiredRetention: 0.9,
    dailyLimit: 0,
    weekStart: 1,
    theme: 'system',
    updatedAt: 0,
    deletedAt: null,
    dirty: 0,
  }
}

export async function getSettings(): Promise<Settings> {
  return (await db().settings.get(SETTINGS_ID)) ?? defaultSettings()
}

export async function saveSettings(patch: Partial<Omit<Settings, 'id' | 'dirty'>>) {
  const cur = await getSettings()
  await db().settings.put({ ...cur, ...patch, id: SETTINGS_ID, deletedAt: null, ...stamp() })
  notifyLocalChange()
}

// ───────────── subjects

export async function addSubject(name: string, color: string): Promise<Subject> {
  const s: Subject = { id: newId(), name: name.trim(), color, createdAt: Date.now(), deletedAt: null, ...stamp() }
  await db().subjects.add(s)
  notifyLocalChange()
  return s
}

export async function updateSubject(id: string, patch: { name?: string; color?: string }) {
  await db().subjects.update(id, { ...patch, ...stamp() })
  notifyLocalChange()
}

/** Soft-deletes the subject and every topic inside it. */
export async function deleteSubject(id: string) {
  const d = db()
  await d.transaction('rw', d.subjects, d.topics, async () => {
    const t = Date.now()
    await d.subjects.update(id, { deletedAt: t, ...stamp() })
    const topics = await d.topics.where('subjectId').equals(id).toArray()
    for (const topic of topics) await d.topics.update(topic.id, { deletedAt: t, ...stamp() })
  })
  notifyLocalChange()
}

// ───────────── topics

export interface TopicInput {
  title: string
  description: string
  answer: string
  subjectId: string
  parentId: string | null
  tags: string[]
  studiedOn: DayStr
  method: Method
  intervals: number[]
}

export async function createTopic(input: TopicInput, scheduler: Scheduler | null): Promise<Topic> {
  const intervals = normalizeIntervals(input.intervals)
  const sched = initSchedule(input.method, input.studiedOn, intervals, scheduler)
  const topic: Topic = {
    id: newId(),
    ...input,
    title: input.title.trim(),
    intervals,
    ...sched,
    archived: false,
    createdAt: Date.now(),
    deletedAt: null,
    ...stamp(),
  }
  await db().topics.add(topic)
  notifyLocalChange()
  return topic
}

/** Edit content only; the schedule is untouched unless the method/intervals/study day change. */
export async function updateTopic(id: string, input: TopicInput, scheduler: Scheduler | null) {
  const old = await db().topics.get(id)
  if (!old) return
  const intervals = normalizeIntervals(input.intervals)
  const scheduleChanged =
    old.method !== input.method ||
    old.studiedOn !== input.studiedOn ||
    (input.method === 'fixed' && JSON.stringify(old.intervals) !== JSON.stringify(intervals))
  const sched = scheduleChanged ? initSchedule(input.method, input.studiedOn, intervals, scheduler) : {}
  await db().topics.update(id, { ...input, title: input.title.trim(), intervals, ...sched, ...stamp() })
  notifyLocalChange()
}

async function descendantIds(id: string): Promise<string[]> {
  const all = await db().topics.toArray()
  const out: string[] = []
  const walk = (pid: string) => {
    for (const t of all) if (t.parentId === pid && t.deletedAt === null) { out.push(t.id); walk(t.id) }
  }
  walk(id)
  return out
}

/** Soft-deletes the topic and its subtopics. */
export async function deleteTopic(id: string) {
  const ids = [id, ...(await descendantIds(id))]
  const t = Date.now()
  await db().transaction('rw', db().topics, async () => {
    for (const x of ids) await db().topics.update(x, { deletedAt: t, ...stamp() })
  })
  notifyLocalChange()
}

export async function setArchived(id: string, archived: boolean) {
  await db().topics.update(id, { archived, ...stamp() })
  notifyLocalChange()
}

/** Manual reschedule: pick any day. Also revives a finished fixed schedule. */
export async function rescheduleTopic(id: string, dueOn: DayStr) {
  await db().topics.update(id, { dueOn, archived: false, ...stamp() })
  notifyLocalChange()
}

/** Restart the schedule from today (used when switching scheduling method). */
export async function restartSchedule(id: string, method: Method, intervals: number[], scheduler: Scheduler | null) {
  const list = normalizeIntervals(intervals)
  const sched = initSchedule(method, today(), list, scheduler)
  await db().topics.update(id, { method, intervals: list, ...sched, ...stamp() })
  notifyLocalChange()
}

// ───────────── reviews

export async function completeReview(topicId: string, rating: Rating, scheduler: Scheduler | null): Promise<Review> {
  const d = db()
  const at = now()
  return d.transaction('rw', d.topics, d.reviews, async () => {
    const topic = await d.topics.get(topicId)
    if (!topic || topic.deletedAt !== null) throw new Error('Topic no longer exists')
    const out = applyReview(topic, rating, scheduler, at)
    const review: Review = {
      id: newId(),
      topicId,
      at: at.getTime(),
      on: toDay(at),
      rating,
      method: topic.method,
      scheduledOn: topic.dueOn,
      nextDueOn: out.dueOn,
      deletedAt: null,
      ...stamp(),
    }
    await d.reviews.add(review)
    await d.topics.update(topicId, { dueOn: out.dueOn, step: out.step, card: out.card, ...stamp() })
    notifyLocalChange()
    return review
  })
}

// ───────────── plans

export async function addPlan(date: DayStr, title: string, topicId: string | null = null): Promise<Plan> {
  const p: Plan = { id: newId(), date, title: title.trim(), done: false, topicId, deletedAt: null, ...stamp() }
  await db().plans.add(p)
  notifyLocalChange()
  return p
}

export async function togglePlan(id: string, done: boolean) {
  await db().plans.update(id, { done, ...stamp() })
  notifyLocalChange()
}

export async function deletePlan(id: string) {
  await db().plans.update(id, { deletedAt: Date.now(), ...stamp() })
  notifyLocalChange()
}
