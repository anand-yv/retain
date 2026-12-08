import Dexie, { type EntityTable } from 'dexie'
import type { Attachment, Plan, Review, Settings, Subject, Topic } from '@/domain/types'

export interface Meta {
  key: string
  value: unknown
}

export type RetainDB = Dexie & {
  subjects: EntityTable<Subject, 'id'>
  topics: EntityTable<Topic, 'id'>
  reviews: EntityTable<Review, 'id'>
  plans: EntityTable<Plan, 'id'>
  settings: EntityTable<Settings, 'id'>
  attachments: EntityTable<Attachment, 'id'>
  meta: EntityTable<Meta, 'key'>
}

let current: RetainDB | null = null

/** Each account gets its own local database so data never mixes on a shared browser. */
export function openDb(userId: string): RetainDB {
  const d = new Dexie(`retain-${userId}`) as RetainDB
  d.version(1).stores({
    subjects: 'id, dirty',
    topics: 'id, subjectId, parentId, dueOn, dirty',
    reviews: 'id, topicId, on, dirty',
    plans: 'id, date, dirty',
    settings: 'id, dirty',
    attachments: 'id, topicId, dirty',
    meta: 'key',
  })
  current = d
  return d
}

export function db(): RetainDB {
  if (!current) throw new Error('Database is not open — sign in first')
  return current
}

export async function closeDb() {
  if (current) {
    current.close()
    current = null
  }
}

export async function wipeDb(userId: string) {
  await closeDb()
  await Dexie.delete(`retain-${userId}`)
}
