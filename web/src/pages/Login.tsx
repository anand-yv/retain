import { ArrowLeft, Inbox, Mail, ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { ApiError, type DevMail } from '@/api/client'
import { useAuth } from '@/api/auth'
import { Badge, Button, Field, PageLoader, TextInput } from '@/ui'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export function LoginPage() {
  const { status, requestCode, verify } = useAuth()
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [mail, setMail] = useState<DevMail | null>(null)
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [cooldown, setCooldown] = useState(0)

  useEffect(() => {
    if (cooldown <= 0) return
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => clearTimeout(id)
  }, [cooldown])

  if (status === 'loading') return <PageLoader />
  if (status === 'authed') return <Navigate to="/" replace />

  const send = async () => {
    if (!EMAIL_RE.test(email.trim())) return setError('Enter a valid email address.')
    setBusy(true)
    setError(null)
    try {
      setMail(await requestCode(email.trim()))
      setStep('code')
      setCode('')
      setCooldown(30)
    } catch (e) {
      setError(e instanceof ApiError && e.offline ? 'Cannot reach the server. Check that the backend is running.' : e instanceof Error ? e.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  const submit = async (value = code) => {
    if (!/^\d{6}$/.test(value)) return setError('Enter the 6-digit code.')
    setBusy(true)
    setError(null)
    try {
      await verify(email.trim(), value)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Verification failed.')
      setBusy(false)
    }
  }

  return (
    <div className="grid min-h-full place-items-center px-4 py-10">
      <div className="relative w-full max-w-md">
        <div className="mb-8 text-center">
          <Link to="/" aria-label="Back to the Retain home page" className="mx-auto mb-4 grid size-14 place-items-center rounded-xl bg-accent text-accent-fg shadow-card">
            <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M6 7h12M6 12h8M6 17h12" /></svg>
          </Link>
          <h1 className="text-3xl font-extrabold tracking-tight">Retain</h1>
          <p className="mt-3 text-sm text-muted">Study today. Remember tomorrow. Retain forever.</p>
        </div>

        <div className="rounded-xl border border-border bg-surface p-6 shadow-card sm:p-8">
          {step === 'email' ? (
            <form
              className="space-y-5"
              onSubmit={(e) => {
                e.preventDefault()
                void send()
              }}
            >
              <div>
                <h2 className="text-lg font-semibold">Sign in or create an account</h2>
                <p className="mt-1 text-sm text-muted">We'll email you a 6-digit code to verify it's really you. No password needed.</p>
              </div>
              <Field label="Email address" error={error} htmlFor="email">
                <TextInput id="email" type="email" autoComplete="email" autoFocus leading={<Mail className="size-4" />} value={email} onChange={(e) => (setEmail(e.target.value), setError(null))} placeholder="you@example.com" />
              </Field>
              <Button type="submit" variant="primary" size="lg" className="w-full" loading={busy}>
                Send verification code
              </Button>
            </form>
          ) : (
            <form
              className="space-y-5"
              onSubmit={(e) => {
                e.preventDefault()
                void submit()
              }}
            >
              <button type="button" onClick={() => (setStep('email'), setError(null))} className="inline-flex cursor-pointer items-center gap-1 text-sm text-muted hover:text-fg">
                <ArrowLeft className="size-4" /> Change email
              </button>
              <div>
                <h2 className="text-lg font-semibold">Check your email</h2>
                <p className="mt-1 text-sm text-muted">
                  We sent a code to <span className="font-medium text-fg">{email.trim()}</span>. It expires in 10 minutes.
                </p>
              </div>

              {mail && (
                <div className="rounded-xl border border-dashed border-accent/50 bg-accent-soft/60 p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-accent"><Inbox className="size-4" /> Dev inbox</span>
                    <Badge tone="accent">Not a real email</Badge>
                  </div>
                  <p className="text-xs text-muted">Emails aren't sent in this build. Here's what would have arrived:</p>
                  <div className="mt-3 rounded-xl bg-surface p-3 text-sm">
                    <p className="text-xs text-muted">To: {mail.to}</p>
                    <p className="font-medium">{mail.subject}</p>
                    <p className="mt-2 text-muted">{mail.body}</p>
                    <p className="my-3 text-center text-3xl font-semibold tracking-[0.35em] text-accent tabular-nums" aria-label={`Code ${mail.code.split('').join(' ')}`}>{mail.code}</p>
                  </div>
                  <Button variant="soft" size="sm" className="mt-3 w-full" onClick={() => (setCode(mail.code), void submit(mail.code))}>
                    Use this code
                  </Button>
                </div>
              )}

              <Field label="Verification code" error={error} htmlFor="code">
                <TextInput
                  id="code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoFocus={!mail}
                  maxLength={6}
                  value={code}
                  onChange={(e) => (setCode(e.target.value.replace(/\D/g, '')), setError(null))}
                  placeholder="000000"
                  className="text-center text-xl tracking-[0.5em] tabular-nums"
                />
              </Field>
              <Button type="submit" variant="primary" size="lg" className="w-full" loading={busy} icon={<ShieldCheck className="size-4" />}>
                Verify and continue
              </Button>
              <p className="text-center text-sm text-muted">
                Didn't get it?{' '}
                <button type="button" disabled={cooldown > 0 || busy} onClick={() => void send()} className="cursor-pointer font-medium text-accent disabled:cursor-not-allowed disabled:opacity-50">
                  {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
                </button>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
