import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import { defaultSettings } from './repo'
import { live } from '@/domain/stats'
import { SETTINGS_ID } from '@/domain/types'

const EMPTY: never[] = []

/** `undefined` while the first query is running. */
export const useSubjects = () => useLiveQuery(async () => live(await db().subjects.toArray()).sort((a, b) => a.createdAt - b.createdAt))
export const useTopics = () => useLiveQuery(async () => live(await db().topics.toArray()))
export const useReviews = () => useLiveQuery(async () => live(await db().reviews.toArray()))
export const usePlans = () => useLiveQuery(async () => live(await db().plans.toArray()))
export const useSettings = () => useLiveQuery(async () => (await db().settings.get(SETTINGS_ID)) ?? defaultSettings())
export const useTopic = (id: string | undefined) =>
  useLiveQuery(async () => (id ? ((await db().topics.get(id)) ?? null) : null), [id])
export const useTopicReviews = (id: string | undefined) =>
  useLiveQuery(
    async () => live(await db().reviews.where('topicId').equals(id ?? '').toArray()).sort((a, b) => a.at - b.at),
    [id],
  ) ?? EMPTY
