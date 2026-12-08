export class ApiError extends Error {
  /** HTTP status, or 0 when the server could not be reached. */
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
  get offline() {
    return this.status === 0
  }
}

export async function api<T = void>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response
  try {
    res = await fetch(path, {
      method: init.method ?? (init.body === undefined ? 'GET' : 'POST'),
      credentials: 'same-origin',
      headers: init.body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    })
  } catch {
    throw new ApiError(0, 'Cannot reach the server')
  }
  if (!res.ok) {
    let message = res.statusText
    try {
      const j = await res.json()
      message = j.message ?? j.error ?? message
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(res.status, message)
  }
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

export interface AuthUser {
  id: string
  email: string
}

/** Dummy mailbox entry returned while the server runs in dev-mailbox mode (no real email is sent). */
export interface DevMail {
  to: string
  subject: string
  body: string
  code: string
  expiresAt: string
}

export interface SyncChange {
  kind: string
  id: string
  updatedAt: number
  deleted: boolean
  data: Record<string, unknown>
  seq?: number
}
