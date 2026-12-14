import { Check, Loader2, RotateCw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { cn } from '@/lib/cn'
import { Button, LogoMark, Spinner } from '@/ui'

/** Roughly how long a sleeping free-tier server takes to start. Only drives the estimate. */
const EXPECTED_S = 75
/** Quick responses never see this screen, just the spinner. */
const SHOW_AFTER_S = 2.5

const STEPS = [
  { at: 0, label: 'Waking up the server' },
  { at: 30, label: 'Starting the app' },
  { at: 65, label: 'Connecting to your data' },
  { at: 90, label: 'Almost there' },
]

/** The server can't report progress while it boots, so this is time-based: it nears 99% but never claims 100. */
function estimate(seconds: number) {
  const p = seconds < EXPECTED_S ? (seconds / EXPECTED_S) * 90 : 90 + 9 * (1 - Math.exp(-(seconds - EXPECTED_S) / EXPECTED_S))
  return Math.min(99, Math.floor(p))
}

function useElapsed() {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const start = Date.now()
    const id = setInterval(() => setSeconds((Date.now() - start) / 1000), 250)
    return () => clearInterval(id)
  }, [])
  return seconds
}

function Progress({ seconds }: { seconds: number }) {
  const percent = estimate(seconds)
  const step = STEPS.reduce((found, s, i) => (percent >= s.at ? i : found), 0)
  return (
    <>
      <div className="flex items-end justify-between gap-3">
        <p className="min-w-0 text-sm font-semibold" aria-live="polite">{STEPS[step].label}…</p>
        <p className="text-3xl leading-none font-extrabold tabular-nums">{percent}<span className="text-base text-muted">%</span></p>
      </div>
      <div
        role="progressbar"
        aria-label="Server start-up (estimated)"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="mt-3 h-2.5 overflow-hidden rounded-[3px] bg-surface-2"
      >
        <div className="h-full rounded-[3px] bg-accent transition-[width] duration-300 ease-linear" style={{ width: `${percent}%` }} />
      </div>
      <ol className="mt-5 space-y-2.5">
        {STEPS.map((s, i) => (
          <li key={s.label} className={cn('flex items-center gap-2.5 text-sm', i > step ? 'text-muted' : 'text-fg')}>
            <span className={cn('grid size-5 shrink-0 place-items-center rounded-[4px]', i < step ? 'bg-ok-soft text-ok' : 'bg-surface-2')}>
              {i < step ? <Check className="size-3.5" /> : i === step ? <Loader2 className="size-3.5 animate-spin text-accent" /> : null}
            </span>
            {s.label}
          </li>
        ))}
      </ol>
      <p className="mt-4 text-xs text-muted">Estimated progress · {Math.floor(seconds)}s so far</p>
    </>
  )
}

/** Full-page wait while the first request is in flight. */
export function WakeScreen() {
  const seconds = useElapsed()
  if (seconds < SHOW_AFTER_S) {
    return (
      <div className="grid min-h-full place-items-center py-20">
        <Spinner className="size-7" />
      </div>
    )
  }
  return (
    <div className="grid min-h-full place-items-center px-4 py-10">
      <div className="anim-slide-up w-full max-w-md">
        <div className="mb-6 text-center">
          <LogoMark className="anim-float mx-auto mb-4 size-14" />
          <h1 className="text-2xl font-extrabold tracking-tight">Getting Retain ready</h1>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted">
            The server sleeps when nobody has used it for a while, so this first load can take a minute or two. Your data is safe.
          </p>
        </div>
        <div className="rounded-md border border-border bg-surface p-5 shadow-card sm:p-6">
          <Progress seconds={seconds} />
        </div>
        {seconds > EXPECTED_S * 1.5 && (
          <div className="mt-4 flex flex-col items-center gap-2 text-center text-sm text-muted">
            <p>This is taking longer than usual.</p>
            <Button size="sm" icon={<RotateCw className="size-4" />} onClick={() => window.location.reload()}>Try again</Button>
          </div>
        )}
      </div>
    </div>
  )
}

/** Small inline version for a slow request on an already-open page (e.g. asking for a login code). */
export function WakeNotice() {
  const seconds = useElapsed()
  if (seconds < SHOW_AFTER_S) return null
  return (
    <div className="anim-fade rounded-md border border-border bg-surface-2/50 p-4">
      <p className="mb-3 text-xs text-muted">The server was asleep and is starting up. Keep this page open.</p>
      <Progress seconds={seconds} />
    </div>
  )
}
