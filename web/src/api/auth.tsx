import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, ApiError, type AuthUser, type DevMail } from './client'
import { closeDb, openDb, wipeDb } from '@/db/db'

type Status = 'loading' | 'anon' | 'authed'
const CACHE_KEY = 'retain-user'

interface AuthCtx {
  status: Status
  user: AuthUser | null
  /** True when running from the local cache because the server is unreachable. */
  offline: boolean
  requestCode: (email: string) => Promise<DevMail | null>
  verify: (email: string, code: string) => Promise<void>
  logout: () => Promise<void>
  deleteAccount: () => Promise<void>
}

const Ctx = createContext<AuthCtx | null>(null)

/** How long to keep retrying while a sleeping server boots. */
const WAKE_LIMIT_MS = 4 * 60_000
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Local preview of the wake-up screen: open http://localhost:8080/login?coldstart=40 (seconds). Ignored elsewhere. */
function simulatedColdStartMs() {
  if (!['localhost', '127.0.0.1'].includes(window.location.hostname)) return 0
  return Math.max(0, Number(new URLSearchParams(window.location.search).get('coldstart')) || 0) * 1000
}
const simulatedMs = simulatedColdStartMs() // read once, before any redirect drops the query string

/** Who is signed in? A gateway error means the server is still starting, not that the session is gone. */
async function fetchMe(): Promise<AuthUser> {
  if (simulatedMs) await sleep(simulatedMs)
  const giveUp = Date.now() + WAKE_LIMIT_MS
  for (;;) {
    try {
      return await api<AuthUser>('/api/auth/me')
    } catch (e) {
      const waking = e instanceof ApiError && [502, 503, 504].includes(e.status)
      if (!waking || Date.now() > giveUp) throw e
      await sleep(3000)
    }
  }
}

function readCache(): AuthUser | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    return raw ? (JSON.parse(raw) as AuthUser) : null
  } catch {
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading')
  const [user, setUser] = useState<AuthUser | null>(null)
  const [offline, setOffline] = useState(false)

  const enter = useCallback((u: AuthUser, isOffline = false) => {
    openDb(u.id)
    localStorage.setItem(CACHE_KEY, JSON.stringify(u))
    setUser(u)
    setOffline(isOffline)
    setStatus('authed')
  }, [])

  useEffect(() => {
    let cancelled = false
    fetchMe()
      .then((u) => !cancelled && enter(u))
      .catch((e) => {
        if (cancelled) return
        const cached = readCache()
        if (e instanceof ApiError && (e.offline || e.status >= 500) && cached) return enter(cached, true)
        if (e instanceof ApiError && e.status === 401) localStorage.removeItem(CACHE_KEY)
        setStatus('anon')
      })
    return () => {
      cancelled = true
    }
  }, [enter])

  const value = useMemo<AuthCtx>(
    () => ({
      status,
      user,
      offline,
      requestCode: async (email) => {
        const res = await api<{ devMail?: DevMail }>('/api/auth/request', { body: { email } })
        return res.devMail ?? null
      },
      verify: async (email, code) => {
        enter(await api<AuthUser>('/api/auth/verify', { body: { email, code } }))
      },
      logout: async () => {
        try {
          await api('/api/auth/logout', { method: 'POST' })
        } catch {
          /* cookie will expire on its own if the server is unreachable */
        }
        localStorage.removeItem(CACHE_KEY)
        await closeDb()
        window.location.assign('/login')
      },
      deleteAccount: async () => {
        await api('/api/account', { method: 'DELETE' })
        if (user) await wipeDb(user.id)
        localStorage.removeItem(CACHE_KEY)
        window.location.assign('/login')
      },
    }),
    [status, user, offline, enter],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

/** True if someone has signed in on this device before. */
export const hasCachedUser = () => readCache() !== null

export function useAuth(): AuthCtx {
  const v = useContext(Ctx)
  if (!v) throw new Error('useAuth must be used inside AuthProvider')
  return v
}
