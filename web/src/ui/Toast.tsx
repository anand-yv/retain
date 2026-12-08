import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

type Tone = 'success' | 'error' | 'info'
interface ToastItem {
  id: number
  tone: Tone
  title: string
  description?: string
  action?: { label: string; run: () => void }
}
type ToastInput = Omit<ToastItem, 'id' | 'tone'> & { tone?: Tone }

const Ctx = createContext<((t: ToastInput) => void) | null>(null)
const icons = { success: CheckCircle2, error: AlertCircle, info: Info }
const tones: Record<Tone, string> = { success: 'text-ok', error: 'text-danger', info: 'text-accent' }

/** In-app notifications. Replaces `window.alert`. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const seq = useRef(0)
  const dismiss = useCallback((id: number) => setItems((l) => l.filter((t) => t.id !== id)), [])
  const push = useCallback(
    (t: ToastInput) => {
      const id = ++seq.current
      setItems((l) => [...l.slice(-3), { tone: 'success', ...t, id }])
      setTimeout(() => dismiss(id), t.action ? 7000 : 4200)
    },
    [dismiss],
  )
  const value = useMemo(() => push, [push])

  return (
    <Ctx.Provider value={value}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed right-4 bottom-20 z-[90] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2 md:bottom-4"
      >
        {items.map((t) => {
          const Icon = icons[t.tone]
          return (
            <div key={t.id} className="anim-slide-up pointer-events-auto flex items-start gap-3 rounded-xl border border-border bg-surface p-3.5 shadow-pop">
              <Icon className={cn('mt-0.5 size-5 shrink-0', tones[t.tone])} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{t.title}</p>
                {t.description && <p className="mt-0.5 text-xs text-muted">{t.description}</p>}
              </div>
              {t.action && (
                <button
                  type="button"
                  onClick={() => {
                    t.action!.run()
                    dismiss(t.id)
                  }}
                  className="cursor-pointer rounded-xl px-2 py-1 text-sm font-medium text-accent hover:bg-accent-soft"
                >
                  {t.action.label}
                </button>
              )}
              <button type="button" aria-label="Dismiss" onClick={() => dismiss(t.id)} className="grid size-6 cursor-pointer place-items-center rounded-xl text-muted hover:bg-surface-2">
                <X className="size-3.5" />
              </button>
            </div>
          )
        })}
      </div>
    </Ctx.Provider>
  )
}

export function useToast() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useToast must be used inside ToastProvider')
  return v
}
