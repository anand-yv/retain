import { DefaultScheduler, Rating as FsrsRating } from 'ts-fsrs'
import { addDaysTo, fromDay, toDay, type DayStr } from '@/lib/dates'
import type { Method, Rating, StoredCard, Topic } from './types'

/** The slice of the ts-fsrs scheduler we rely on (its generics default to FSRS-7; we run FSRS-6). */
interface Card {
  dueAt: Date
  lastReviewAt: Date | null
  scheduledDays: number
  [key: string]: unknown
}
export interface Scheduler {
  newCard(o: { now: Date }): Card
  review(o: { card: Card; grade: FsrsRating; now: Date }): { card: Card }
  chrono: { difference(a: Date, b: Date): number }
  model: { forgettingCurve(card: Card, elapsedDays: number): number }
}

const cache = new Map<number, Promise<Scheduler>>()
/** FSRS schedulers are async to build; cache one per retention target. */
export function loadScheduler(retention: number): Promise<Scheduler> {
  const key = Math.round(retention * 1000)
  let s = cache.get(key)
  if (!s) {
    s = DefaultScheduler({
      version: 'FSRS-6',
      desiredRetention: key / 1000,
      enableShortTerm: false, // topics are revised in whole days, not minutes
      enableFuzz: false, // deterministic dates
      maximumInterval: 36500,
    }) as unknown as Promise<Scheduler>
    cache.set(key, s)
  }
  return s
}

const toStored = (c: Card): StoredCard => ({
  ...c,
  dueAt: c.dueAt.toISOString(),
  lastReviewAt: c.lastReviewAt ? c.lastReviewAt.toISOString() : null,
})
const fromStored = (c: StoredCard): Card =>
  ({ ...c, dueAt: new Date(c.dueAt), lastReviewAt: c.lastReviewAt ? new Date(c.lastReviewAt) : null }) as unknown as Card

export interface ScheduleState {
  dueOn: DayStr | null
  step: number
  card: StoredCard | null
}

export function normalizeIntervals(list: number[]): number[] {
  return [...new Set(list.map((n) => Math.round(n)).filter((n) => Number.isFinite(n) && n >= 1 && n <= 3650))].sort((a, b) => a - b)
}

/** Gap in days between ladder step `from` (exclusive) and `to` (inclusive). */
function gap(intervals: number[], from: number, to: number): number {
  const base = from < 0 ? 0 : intervals[from]
  return Math.max(1, intervals[to] - base)
}

/**
 * Start (or restart) a schedule as if the topic was just studied on `studiedOn`.
 * FSRS treats the study session as a first exposure rated "Good".
 */
export function initSchedule(
  method: Method,
  studiedOn: DayStr,
  intervals: number[],
  scheduler: Scheduler | null,
): ScheduleState {
  if (method === 'fixed') {
    const list = normalizeIntervals(intervals)
    if (list.length === 0) throw new Error('At least one interval is required')
    return { dueOn: addDaysTo(studiedOn, list[0]), step: 0, card: null }
  }
  if (!scheduler) throw new Error('FSRS scheduler not loaded')
  const at = new Date(fromDay(studiedOn).getTime() + 12 * 3600_000)
  const first = scheduler.review({ card: scheduler.newCard({ now: at }), grade: FsrsRating.Good, now: at }).card
  return { dueOn: toDay(first.dueAt), step: 0, card: toStored(first) }
}

export interface ReviewOutcome extends ScheduleState {
  /** Days from the review day until the next one (0 when finished). */
  intervalDays: number
}

export function applyReview(topic: Topic, rating: Rating, scheduler: Scheduler | null, at: Date): ReviewOutcome {
  const day = toDay(at)
  if (topic.method === 'fixed') {
    const iv = topic.intervals
    const k = topic.step
    const nextStep = rating === 1 ? 0 : rating === 2 ? k : rating === 3 ? k + 1 : k + 2
    if (nextStep >= iv.length) return { dueOn: null, step: iv.length, card: null, intervalDays: 0 }
    const days = rating === 1 ? gap(iv, -1, 0) : rating === 2 ? gap(iv, k - 1, k) : gap(iv, k, nextStep)
    return { dueOn: addDaysTo(day, days), step: nextStep, card: null, intervalDays: days }
  }
  if (!scheduler || !topic.card) throw new Error('FSRS state missing')
  const next = scheduler.review({ card: fromStored(topic.card), grade: rating as FsrsRating, now: at }).card
  const dueOn = toDay(next.dueAt)
  return { dueOn, step: 0, card: toStored(next), intervalDays: Math.max(1, Math.round(next.scheduledDays)) }
}

/** What each rating button would do — used to label buttons ("Good · 6 days"). */
export function previewRatings(topic: Topic, scheduler: Scheduler | null, at: Date): Record<Rating, ReviewOutcome> {
  const out = {} as Record<Rating, ReviewOutcome>
  for (const r of [1, 2, 3, 4] as Rating[]) out[r] = applyReview(topic, r, scheduler, at)
  return out
}

/** Fixed mode: the dates still ahead if every remaining revision is rated Good. */
export function projectedLadder(topic: Topic): DayStr[] {
  if (topic.method !== 'fixed' || !topic.dueOn) return []
  const dates = [topic.dueOn]
  for (let k = topic.step + 1; k < topic.intervals.length; k++) {
    dates.push(addDaysTo(dates[dates.length - 1], gap(topic.intervals, k - 1, k)))
  }
  return dates
}

/** FSRS: estimated probability of recall right now (0–1), or null. */
export function retrievability(topic: Topic, scheduler: Scheduler | null, at: Date): number | null {
  if (topic.method !== 'fsrs' || !topic.card || !scheduler) return null
  const card = fromStored(topic.card)
  if (!card.lastReviewAt) return null
  const elapsed = Math.max(0, scheduler.chrono.difference(card.lastReviewAt, at))
  return scheduler.model.forgettingCurve(card, elapsed)
}
