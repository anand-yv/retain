import type { DayStr } from '@/lib/dates'

export type Method = 'fsrs' | 'fixed'
export type Rating = 1 | 2 | 3 | 4 // Again, Hard, Good, Easy
export const RATING_LABEL: Record<Rating, string> = { 1: 'Again', 2: 'Hard', 3: 'Good', 4: 'Easy' }

/** Fields every synced record carries. `dirty` is local-only bookkeeping. */
export interface Base {
  id: string
  updatedAt: number
  deletedAt: number | null
  dirty: 0 | 1
}

export interface Subject extends Base {
  name: string
  color: string
  createdAt: number
}

export interface StoredCard {
  [key: string]: unknown
  dueAt: string
  lastReviewAt: string | null
}

export interface Topic extends Base {
  subjectId: string
  parentId: string | null
  title: string
  description: string
  /** Hidden during revision until revealed. Absent on topics saved before this field existed. */
  answer?: string
  tags: string[]
  studiedOn: DayStr
  method: Method
  intervals: number[]
  /** FSRS memory state (null for fixed-interval topics). */
  card: StoredCard | null
  /** Fixed mode: index into `intervals` of the revision being awaited. */
  step: number
  /** Next revision day; null once a fixed schedule is finished. */
  dueOn: DayStr | null
  archived: boolean
  createdAt: number
}

/** Immutable log entry — one per completed revision. */
export interface Review extends Base {
  topicId: string
  at: number
  on: DayStr
  rating: Rating
  method: Method
  /** The day this revision was originally scheduled for. */
  scheduledOn: DayStr | null
  nextDueOn: DayStr | null
}

export interface Plan extends Base {
  date: DayStr
  title: string
  done: boolean
  topicId: string | null
}

export type ThemePref = 'system' | 'light' | 'dark'

export interface Settings extends Base {
  defaultMethod: Method
  defaultIntervals: number[]
  desiredRetention: number
  /** 0 = unlimited. */
  dailyLimit: number
  weekStart: 0 | 1
  theme: ThemePref
}

/** Reserved for the future image-attachment feature: stored and synced, no UI yet. */
export interface Attachment extends Base {
  topicId: string
  name: string
  mime: string
  size: number
  storageKey: string | null
}

export type EntityKind = 'subjects' | 'topics' | 'reviews' | 'plans' | 'settings' | 'attachments'

export const SETTINGS_ID = 'settings'
export const DEFAULT_INTERVALS = [1, 3, 7, 14, 30, 60, 120]
