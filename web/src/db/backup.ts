import { db } from './db'
import { notifyLocalChange } from './events'
import type { EntityKind } from '@/domain/types'

const KINDS: EntityKind[] = ['subjects', 'topics', 'reviews', 'plans', 'settings', 'attachments']
const FORMAT = 'retain-backup'

interface Row {
  id: string
  updatedAt: number
  deletedAt: number | null
  dirty: 0 | 1
  [k: string]: unknown
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const table = (k: EntityKind) => (db() as any)[k] as import('dexie').Table<Row, string>

export async function exportBackup(): Promise<string> {
  const data: Record<string, unknown[]> = {}
  for (const k of KINDS) {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    data[k] = (await table(k).toArray()).map(({ dirty, ...rest }) => rest)
  }
  return JSON.stringify({ format: FORMAT, version: 1, exportedAt: new Date().toISOString(), data }, null, 2)
}

export function downloadText(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export interface ImportResult {
  added: number
  updated: number
  skipped: number
}

/** Merge a backup: newer records win, nothing is deleted. Imported rows are queued for sync. */
export async function importBackup(text: string): Promise<ImportResult> {
  let json: { format?: string; version?: number; data?: Record<string, unknown> }
  try {
    json = JSON.parse(text)
  } catch {
    throw new Error('This file is not valid JSON.')
  }
  if (json.format !== FORMAT || json.version !== 1 || typeof json.data !== 'object' || json.data === null) {
    throw new Error('This is not an Retain backup file.')
  }
  const result: ImportResult = { added: 0, updated: 0, skipped: 0 }
  for (const k of KINDS) {
    const rows = json.data[k]
    if (rows === undefined) continue
    if (!Array.isArray(rows)) throw new Error(`Backup section "${k}" is malformed.`)
    for (const raw of rows) {
      const r = raw as Row
      if (typeof r?.id !== 'string' || typeof r.updatedAt !== 'number') {
        result.skipped++
        continue
      }
      if (k === 'topics' && (typeof r.title !== 'string' || typeof r.subjectId !== 'string' || typeof r.studiedOn !== 'string')) {
        result.skipped++
        continue
      }
      const local = await table(k).get(r.id)
      if (local && local.updatedAt >= r.updatedAt) {
        result.skipped++
        continue
      }
      await table(k).put({ ...r, deletedAt: r.deletedAt ?? null, dirty: 1 })
      if (local) result.updated++
      else result.added++
    }
  }
  notifyLocalChange()
  return result
}

/** Marks every local record deleted (kept as tombstones so other devices converge). */
export async function clearAllData() {
  const t = Date.now()
  for (const k of KINDS) {
    if (k === 'settings') continue
    await table(k).toCollection().modify((r) => {
      r.deletedAt = r.deletedAt ?? t
      r.updatedAt = t
      r.dirty = 1
    })
  }
  notifyLocalChange()
}
