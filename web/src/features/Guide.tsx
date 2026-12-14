import * as D from '@radix-ui/react-dialog'
import { ArrowRight, Compass, MousePointerClick, PlusCircle, Wand2 } from 'lucide-react'
import { createContext, useCallback, useContext, useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTopics } from '@/db/hooks'
import { loadSampleData } from '@/db/sample'
import { Button, useToast } from '@/ui'
import { useTopicEditor } from './TopicEditor'
import { useScheduler } from './hooks'

/** Remembered per device, in this browser only. */
const KEY = 'retain-guide-seen'

/** Each stop points at a real control, marked in the app with `data-tour="<target>"`. */
const STOPS = [
  { target: 'new', title: 'Add what you studied', body: 'A topic has a title, a question (the description) and an answer that stays hidden while you revise.', action: 'Click it to add your first topic now' },
  { target: '/topics', title: 'Topics', body: 'Everything you added, grouped by subject. Search, nest sub-topics and filter by tag.', action: 'Click Topics to open it' },
  { target: '/revise', title: 'Revise', body: 'What is due now. Answer from memory, show the answer, then rate how it went.', action: 'Click Revise to open it' },
  { target: '/schedule', title: 'Schedule', body: 'Overdue, today and the coming days, so you know what is ahead.', action: 'Click Schedule to open it' },
  { target: '/calendar', title: 'Calendar', body: 'Your month at a glance. Pick a day to see it or plan something.', action: 'Click Calendar to open it' },
  { target: '/analytics', title: 'Insights', body: 'Streaks, weekly revisions and how well you remember.', action: 'Click Insights to open it' },
  { target: '/settings', title: 'Settings', body: 'Theme, scheduling, backups, and this tour if you want it again.', action: 'Click Settings to open it' },
]
const FINISH = STOPS.length + 1 // step 0 is the welcome card

function seen() {
  try {
    return localStorage.getItem(KEY) !== null
  } catch {
    return true // storage blocked: don't nag on every visit
  }
}

function markSeen() {
  try {
    localStorage.setItem(KEY, '1')
  } catch {
    /* nothing to remember it in */
  }
}

const Ctx = createContext<() => void>(() => {})
export const useStartGuide = () => useContext(Ctx)

/** Runs the tour once on a new device, and again whenever it is asked for. Lives in the Shell so it survives navigation. */
export function GuideProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(() => !seen())
  const start = useCallback(() => setOpen(true), [])
  const close = useCallback(() => {
    markSeen()
    setOpen(false)
  }, [])
  return (
    <Ctx.Provider value={start}>
      {children}
      {open && <Tour onClose={close} />}
    </Ctx.Provider>
  )
}

/** Position of the visible element for a stop (desktop and mobile each render their own copy). */
function useTargetRect(target: string | undefined) {
  const [found, setFound] = useState<DOMRect | null>(null)
  useEffect(() => {
    if (!target) return
    const measure = () => {
      const el = [...document.querySelectorAll(`[data-tour="${target}"]`)].find((e) => e.getClientRects().length > 0)
      setFound(el ? el.getBoundingClientRect() : null)
    }
    const frame = requestAnimationFrame(measure)
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure, true)
    }
  }, [target])
  // Keep the previous position until the next one is measured, so the highlight glides instead of flashing.
  return target ? found : null
}

/** Beside a sidebar item; otherwise above or below the control, always inside the screen. */
function cardStyle(rect: DOMRect | null): CSSProperties {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const width = Math.min(360, vw - 24)
  const middle = (vw - width) / 2
  if (!rect) return { width, left: middle, top: '50%', transform: 'translateY(-50%)' }
  if (vw >= 768 && rect.right < 260) return { width, left: rect.right + 16, top: Math.max(12, Math.min(rect.top - 20, vh - 340)) }
  const left = Math.max(12, Math.min(rect.left + rect.width / 2 - width / 2, vw - width - 12))
  return rect.top > vh / 2 ? { width, left, bottom: vh - rect.top + 16 } : { width, left, top: rect.bottom + 16 }
}

function Tour({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState(0)
  const navigate = useNavigate()
  const openEditor = useTopicEditor()
  const topics = useTopics()
  const scheduler = useScheduler()
  const toast = useToast()

  /** Every way out of the tour lands on Home. */
  const finish = () => {
    onClose()
    navigate('/')
  }

  const stop = step > 0 && step < FINISH ? STOPS[step - 1] : undefined
  const rect = useTargetRect(stop?.target)

  const addTopic = () => {
    finish()
    openEditor()
  }
  const useHighlighted = () => {
    if (!stop) return
    if (stop.target === 'new') return addTopic()
    navigate(stop.target)
    setStep(step + 1)
  }
  const trySamples = async () => {
    finish()
    const r = await loadSampleData(scheduler!)
    toast({ title: 'Sample data loaded', description: `${r.topics} topics and ${r.reviews} past revisions.` })
  }

  return (
    <D.Root open onOpenChange={(o) => !o && finish()}>
      <D.Portal>
        <D.Content
          className="fixed inset-0 z-50 outline-none"
          onInteractOutside={(e) => e.preventDefault()}
          // Keep page shortcuts (e.g. Space / 1–4 on Revise) from firing while the tour is up.
          onKeyDown={(e) => e.stopPropagation()}
        >
          {!rect && <div className="absolute inset-0 bg-black/60" />}

          <div className="anim-fade fixed z-10 transition-[top,left] duration-300 max-h-[92dvh] overflow-y-auto rounded-md border border-border bg-surface p-5 shadow-pop" style={cardStyle(rect)}>
            {step === 0 && (
              <>
                <D.Title className="text-xl font-extrabold tracking-tight">Welcome to Retain</D.Title>
                <D.Description className="mt-2 text-sm leading-relaxed text-muted">
                  Want a quick look around? You'll see each part of the app, and you can click anything that lights up.
                </D.Description>
                <div className="mt-5 flex flex-wrap justify-end gap-2">
                  <Button variant="ghost" onClick={finish}>Skip tour</Button>
                  <Button variant="primary" icon={<Compass className="size-4" />} onClick={() => setStep(1)}>Show me around</Button>
                </div>
              </>
            )}

            {stop && (
              <>
                <p className="mb-1 text-xs font-semibold text-muted">{step} of {STOPS.length}</p>
                <D.Title className="text-lg font-bold">{stop.title}</D.Title>
                <D.Description className="mt-1.5 text-sm leading-relaxed text-muted">{stop.body}</D.Description>
                <p className="mt-3 flex items-center gap-2 rounded-md bg-accent-soft px-3 py-2 text-[13px] font-semibold text-accent">
                  <MousePointerClick className="size-4 shrink-0" /> {stop.action}
                </p>
                <div className="mt-4 flex items-center justify-between gap-2">
                  <Button variant="ghost" size="sm" onClick={finish}>Skip tour</Button>
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => setStep(step - 1)}>Back</Button>
                    <Button size="sm" variant="primary" onClick={() => setStep(step + 1)}>Next</Button>
                  </div>
                </div>
              </>
            )}

            {step === FINISH && (
              <>
                <D.Title className="text-xl font-extrabold tracking-tight">Where do you want to start?</D.Title>
                <D.Description className="mt-1.5 text-sm text-muted">Pick one. You can always do the others later.</D.Description>
                <div className="mt-4 space-y-2">
                  <Choice icon={<PlusCircle className="size-5" />} title="Add my first topic" hint="Start with something you studied today" onClick={addTopic} />
                  {topics?.length === 0 && (
                    <Choice icon={<Wand2 className="size-5" />} title="Try it with sample data" hint="See a filled-in app first" disabled={!scheduler} onClick={() => void trySamples()} />
                  )}
                  <Choice icon={<Compass className="size-5" />} title="Look around on my own" hint="Close the tour" onClick={finish} />
                </div>
              </>
            )}
          </div>

          {stop && rect && (
            <button
              type="button"
              aria-label={stop.action}
              onClick={useHighlighted}
              className="fixed cursor-pointer rounded-md border-2 border-accent transition-all duration-300 focus-visible:outline-2"
              style={{ top: rect.top - 4, left: rect.left - 4, width: rect.width + 8, height: rect.height + 8, boxShadow: '0 0 0 9999px rgb(0 0 0 / 0.6)' }}
            >
              <span aria-hidden className="pointer-events-none absolute inset-0 animate-pulse rounded-[4px] ring-4 ring-accent/50" />
            </button>
          )}
        </D.Content>
      </D.Portal>
    </D.Root>
  )
}

function Choice({ icon, title, hint, onClick, disabled }: { icon: ReactNode; title: string; hint: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="group flex w-full cursor-pointer items-center gap-3 rounded-md border border-border p-3 text-left transition-colors hover:border-fg/40 hover:bg-surface-2 disabled:opacity-50"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-md bg-accent-soft text-accent">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold">{title}</span>
        <span className="block text-xs text-muted">{hint}</span>
      </span>
      <ArrowRight className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5" />
    </button>
  )
}
