import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { api, ApiError, type SyncChange } from '@/api/client'
import { db } from './db'
import { onLocalChange } from './events'
import type { EntityKind } from '@/domain/types'

const KINDS: EntityKind[] = ['subjects', 'topics', 'reviews', 'plans', 'settings', 'attachments']
const BATCH = 200

interface Row {
  id: string
  updatedAt: number
  deletedAt: number | null
  dirty: 0 | 1
  [k: string]: unknown
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const table = (k: EntityKind) => (db() as any)[k] as import('dexie').Table<Row, string>

async function push(): Promise<void> {
  for (;;) {
    const changes: SyncChange[] = []
    const sent: { kind: EntityKind; id: string; updatedAt: number }[] = []
    for (const kind of KINDS) {
      const rows = await table(kind).where('dirty').equals(1).limit(BATCH).toArray()
      for (const r of rows) {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { dirty, ...data } = r
        changes.push({ kind, id: r.id, updatedAt: r.updatedAt, deleted: r.deletedAt !== null, data })
        sent.push({ kind, id: r.id, updatedAt: r.updatedAt })
      }
    }
    if (changes.length === 0) return
    await api('/api/sync/push', { body: { changes } })
    // Clear the flag only if the row was not edited again while the request was in flight.
    for (const s of sent) {
      await table(s.kind).where('id').equals(s.id).and((r) => r.updatedAt === s.updatedAt).modify({ dirty: 0 })
    }
  }
}

async function pull(): Promise<void> {
  const meta = db().meta
  let cursor = ((await meta.get('cursor'))?.value as number | undefined) ?? 0
  for (;;) {
    const res = await api<{ changes: SyncChange[]; cursor: number; hasMore: boolean }>(
      `/api/sync/pull?since=${cursor}&limit=500`,
    )
    for (const c of res.changes) {
      if (!KINDS.includes(c.kind as EntityKind)) continue
      const t = table(c.kind as EntityKind)
      const local = await t.get(c.id)
      // Last-write-wins per record (reviews are append-only, so in practice they only ever arrive once).
      if (local && c.updatedAt <= local.updatedAt) continue
      await t.put({
        ...(c.data as Row),
        id: c.id,
        updatedAt: c.updatedAt,
        deletedAt: c.deleted ? ((c.data.deletedAt as number | null) ?? c.updatedAt) : null,
        dirty: 0,
      })
    }
    cursor = res.cursor
    await meta.put({ key: 'cursor', value: cursor })
    if (!res.hasMore) return
  }
}

export type SyncState = 'idle' | 'syncing' | 'offline' | 'error'
interface SyncCtx {
  state: SyncState
  lastSyncedAt: number | null
  syncNow: () => Promise<void>
}
const Ctx = createContext<SyncCtx | null>(null)

export function SyncProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SyncState>('idle')
  const [lastSyncedAt, setLast] = useState<number | null>(null)
  const running = useRef(false)
  const again = useRef(false)

  const syncNow = useCallback(async () => {
    if (running.current) {
      again.current = true // a change arrived mid-sync: run one more pass afterwards
      return
    }
    running.current = true
    try {
      do {
        again.current = false
        setState('syncing')
        try {
          await push()
          await pull()
          setLast(Date.now())
          setState('idle')
        } catch (e) {
          setState(e instanceof ApiError && e.offline ? 'offline' : 'error')
        }
      } while (again.current)
    } finally {
      running.current = false
    }
  }, [])

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const soon = () => {
      clearTimeout(timer)
      timer = setTimeout(() => void syncNow(), 1500)
    }
    void syncNow()
    const off = onLocalChange(soon)
    const onOnline = () => void syncNow()
    const onVisible = () => document.visibilityState === 'visible' && void syncNow()
    window.addEventListener('online', onOnline)
    document.addEventListener('visibilitychange', onVisible)
    const poll = setInterval(() => void syncNow(), 60_000)
    return () => {
      clearTimeout(timer)
      clearInterval(poll)
      off()
      window.removeEventListener('online', onOnline)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [syncNow])

  const value = useMemo(() => ({ state, lastSyncedAt, syncNow }), [state, lastSyncedAt, syncNow])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useSync(): SyncCtx {
  const v = useContext(Ctx)
  if (!v) throw new Error('useSync must be used inside SyncProvider')
  return v
}
