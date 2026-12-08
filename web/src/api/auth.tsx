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
    api<AuthUser>('/api/auth/me')
      .then((u) => !cancelled && enter(u))
      .catch((e) => {
        if (cancelled) return
        const cached = readCache()
        if (e instanceof ApiError && e.offline && cached) return enter(cached, true)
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

export function useAuth(): AuthCtx {
  const v = useContext(Ctx)
  if (!v) throw new Error('useAuth must be used inside AuthProvider')
  return v
}
