import {
  ArrowRight, BarChart3, Brain, CalendarClock, CalendarDays, Check, ChevronDown, CloudOff, Download, Eye, FolderTree,
  Keyboard, Layers, Moon, RefreshCw, Repeat, Sun, Tags, Timer, Zap,
} from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '@/lib/cn'

/* ---------- helpers ---------- */

/** Flags an element once it scrolls into view so CSS can animate it in. */
function useInView<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || seen) return
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true)
          io.disconnect()
        }
      },
      { threshold: 0.15 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [seen])
  return [ref, seen] as const
}

function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  const [ref, seen] = useInView<HTMLDivElement>()
  return (
    <div ref={ref} data-in={seen} className={cn('reveal', className)} style={{ '--d': `${delay}ms` } as React.CSSProperties}>
      {children}
    </div>
  )
}

function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('flex items-center gap-2.5 text-lg font-extrabold tracking-tight', className)}>
      <span className="grid size-8 place-items-center rounded-md bg-accent text-accent-fg">
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round"><path d="M6 7h12M6 12h8M6 17h12" /></svg>
      </span>
      RETAIN
    </span>
  )
}

const btn = 'inline-flex h-11 items-center justify-center gap-2 rounded-md px-6 text-[15px] font-semibold transition-all'
const btnPrimary = `${btn} bg-primary text-primary-fg hover:opacity-85 hover:-translate-y-0.5`
const btnSecondary = `${btn} border border-border bg-surface text-fg hover:border-fg/40 hover:bg-surface-2`

function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="mb-3 text-xs font-bold tracking-[0.16em] text-muted uppercase">{children}</p>
}

/* ---------- nav ---------- */

function ThemeSwitch() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  const toggle = () => {
    const next = !dark
    document.documentElement.classList.toggle('dark', next)
    localStorage.setItem('retain-theme', next ? 'dark' : 'light')
    setDark(next)
  }
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
      className="grid size-9 cursor-pointer place-items-center rounded-md text-muted transition-colors hover:bg-surface-2 hover:text-fg"
    >
      {dark ? <Sun className="size-[18px]" /> : <Moon className="size-[18px]" />}
    </button>
  )
}

function Nav() {
  const [stuck, setStuck] = useState(false)
  useEffect(() => {
    const on = () => setStuck(window.scrollY > 8)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  return (
    <header className={cn('sticky top-0 z-30 border-b transition-colors', stuck ? 'border-border bg-bg/90 backdrop-blur' : 'border-transparent bg-bg')}>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Link to="/" aria-label="Retain home"><Logo /></Link>
        <nav className="hidden items-center gap-7 text-sm font-medium text-muted md:flex" aria-label="Sections">
          <a href="#how" className="transition-colors hover:text-fg">How it works</a>
          <a href="#features" className="transition-colors hover:text-fg">Features</a>
          <a href="#scheduling" className="transition-colors hover:text-fg">Scheduling</a>
          <a href="#faq" className="transition-colors hover:text-fg">FAQ</a>
        </nav>
        <div className="flex items-center gap-1.5">
          <ThemeSwitch />
          <Link to="/login" className="hidden h-9 items-center rounded-md px-3 text-sm font-semibold text-fg transition-colors hover:bg-surface-2 sm:inline-flex">Sign in</Link>
          <Link to="/login" className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-4 text-sm font-semibold text-primary-fg transition-opacity hover:opacity-85">Get started</Link>
        </div>
      </div>
    </header>
  )
}

/* ---------- hero ---------- */

const CARDS = [
  { subject: 'Biology', title: 'Photosynthesis: light reactions', tags: ['exam', 'chapter 8'], notes: ['Happens in the thylakoid membranes', 'Water splits, releasing O₂', 'Makes ATP + NADPH for the Calvin cycle'] },
  { subject: 'Spanish', title: 'Subjunctive: when to use it', tags: ['grammar'], notes: ['Wishes, doubts and emotions', 'Triggered by "que" after those verbs', 'Quiero que vengas · Dudo que sea'] },
  { subject: 'System design', title: 'Consistent hashing', tags: ['interview'], notes: ['Keys and nodes share one hash ring', 'Adding a node moves only ~1/N keys', 'Virtual nodes even out the load'] },
]
const RATINGS = [
  { label: 'Forgot it', tone: 'border-danger/40 text-danger', hint: 'Tomorrow' },
  { label: 'Hard', tone: 'border-warn/40 text-warn', hint: '2 days' },
  { label: 'Good', tone: 'border-ok/40 text-ok', hint: '6 days' },
  { label: 'Easy', tone: 'border-accent/40 text-accent', hint: '14 days' },
]

function RevisionMock() {
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1700)
    return () => clearInterval(id)
  }, [])
  const card = CARDS[Math.floor(tick / 4) % CARDS.length]
  const phase = tick % 4 // 0 recall · 1 notes shown · 2/3 rated
  const revealed = phase >= 1
  const rated = phase >= 2
  return (
    <div className="relative mx-auto w-full max-w-[460px]">
      <div className="anim-float absolute -top-5 -right-3 z-10 hidden items-center gap-2 rounded-md border border-border bg-surface px-3 py-2 text-xs font-semibold shadow-card sm:flex">
        <span className="relative grid size-2 place-items-center"><span className="anim-ping absolute size-2 rounded-full bg-ok" /><span className="size-2 rounded-full bg-ok" /></span>
        Synced
      </div>
      <div className="anim-float absolute -bottom-5 -left-4 z-10 hidden rounded-md border border-border bg-hl px-3 py-2 text-xs font-bold text-hl-fg shadow-card sm:block" style={{ animationDelay: '1.2s' }}>
        5 topics due today
      </div>

      <div className="rounded-lg border border-border bg-surface p-5 shadow-card">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-muted">Topic {(Math.floor(tick / 4) % CARDS.length) + 1} of {CARDS.length}</span>
          <span className="rounded-[4px] border border-accent/25 bg-accent-soft px-2 py-0.5 font-semibold text-accent">{card.subject}</span>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-[3px] bg-surface-2">
          <div className="h-full rounded-[3px] bg-accent transition-all duration-700" style={{ width: `${((Math.floor(tick / 4) % CARDS.length) * 4 + phase + 1) * (100 / 12)}%` }} />
        </div>

        <div key={card.title} className="anim-fade">
          <h3 className="mt-5 text-xl leading-snug font-extrabold tracking-tight">{card.title}</h3>
          <div className="mt-2 flex gap-1.5">
            {card.tags.map((t) => <span key={t} className="rounded-[4px] bg-surface-2 px-2 py-0.5 text-[11px] font-semibold text-muted">#{t}</span>)}
          </div>
        </div>

        <div className="mt-5 min-h-[112px] rounded-md bg-surface-2 p-4">
          {!revealed ? (
            <div className="flex h-[80px] flex-col items-center justify-center gap-2 text-center">
              <Brain className="size-5 text-muted" />
              <p className="text-sm font-medium text-muted">Say it out loud first, then check your notes.</p>
            </div>
          ) : (
            <ul key={card.title + 'n'} className="space-y-2">
              {card.notes.map((n, i) => (
                <li key={n} className="anim-slide-up flex gap-2 text-sm" style={{ animationDelay: `${i * 110}ms`, animationFillMode: 'backwards' }}>
                  <Check className="mt-0.5 size-4 shrink-0 text-ok" />{n}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="mt-4 grid grid-cols-4 gap-2">
          {RATINGS.map((r, i) => {
            const picked = rated && i === 2
            return (
              <div
                key={r.label}
                className={cn(
                  'rounded-md border bg-surface px-1 py-2 text-center text-xs font-bold transition-all duration-300',
                  r.tone,
                  !revealed && 'opacity-40',
                  picked && 'scale-105 bg-ok-soft shadow-card',
                )}
              >
                {r.label}
                <span className="mt-0.5 block text-[10px] font-medium text-muted">{r.hint}</span>
              </div>
            )
          })}
        </div>
        <p className={cn('mt-3 h-5 text-center text-xs font-semibold text-ok transition-opacity duration-300', rated ? 'opacity-100' : 'opacity-0')}>
          Nice. See this again in 6 days.
        </p>
      </div>
    </div>
  )
}

function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-[0.5] [background-image:radial-gradient(var(--border)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_72%)]" />
      <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-5 pt-14 pb-20 lg:grid-cols-[1.05fr_0.95fr] lg:pt-20 lg:pb-28">
        <div>
          <div className="anim-slide-up mb-6 inline-flex items-center gap-2 rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-semibold">
            <Zap className="size-3.5 text-accent" /> Spaced repetition for everything you learn
          </div>
          <h1 className="anim-slide-up text-[44px] leading-[1.04] font-extrabold tracking-tight sm:text-6xl" style={{ animationDelay: '60ms', animationFillMode: 'backwards' }}>
            Study today.<br />
            Remember <span className="hl-sweep px-1">tomorrow.</span><br />
            Retain forever.
          </h1>
          <p className="anim-slide-up mt-6 max-w-xl text-lg leading-relaxed text-muted" style={{ animationDelay: '140ms', animationFillMode: 'backwards' }}>
            You forget most of what you learn within days. Retain keeps a log of everything you study and tells you exactly
            what to revise each day, right before you would have forgotten it.
          </p>
          <div className="anim-slide-up mt-8 flex flex-wrap gap-3" style={{ animationDelay: '220ms', animationFillMode: 'backwards' }}>
            <Link to="/login" className={btnPrimary}>Start retaining <ArrowRight className="size-4" /></Link>
            <a href="#how" className={btnSecondary}>See how it works</a>
          </div>
          <ul className="anim-slide-up mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium text-muted" style={{ animationDelay: '300ms', animationFillMode: 'backwards' }}>
            {['No password, just an emailed code', 'Works offline', 'Syncs across your devices'].map((t) => (
              <li key={t} className="flex items-center gap-1.5"><Check className="size-4 text-ok" />{t}</li>
            ))}
          </ul>
        </div>
        <div className="anim-slide-up" style={{ animationDelay: '200ms', animationFillMode: 'backwards' }}>
          <RevisionMock />
        </div>
      </div>
    </section>
  )
}

function Marquee() {
  const items = ['Anatomy', 'Spanish', 'System design', 'Organic chemistry', 'Guitar theory', 'Contract law', 'Calculus', 'Japanese kanji', 'Machine learning', 'World history', 'Pharmacology', 'Rust', 'Music theory', 'Economics']
  const row = (key: string) => (
    <div key={key} className="flex shrink-0 items-center gap-3 pr-3" aria-hidden={key === 'b'}>
      {items.map((i) => <span key={i} className="rounded-md border border-border bg-surface px-4 py-2 text-sm font-semibold whitespace-nowrap">{i}</span>)}
    </div>
  )
  return (
    <section className="marquee border-y border-border bg-surface-2/60 py-6" aria-label="Things people can learn with Retain">
      <p className="mb-4 text-center text-xs font-bold tracking-[0.16em] text-muted uppercase">Works for anything you need to remember</p>
      <div className="overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_10%,black_90%,transparent)]">
        <div className="anim-marquee flex w-max">{row('a')}{row('b')}</div>
      </div>
    </section>
  )
}

/* ---------- forgetting curve ---------- */

function CurveSection() {
  const [ref, seen] = useInView<HTMLDivElement>()
  return (
    <section className="mx-auto max-w-6xl px-5 py-20 lg:py-28">
      <div className="grid items-center gap-12 lg:grid-cols-2">
        <Reveal>
          <Eyebrow>The problem</Eyebrow>
          <h2 className="text-3xl leading-tight font-extrabold tracking-tight sm:text-4xl">Your brain deletes things on a schedule.</h2>
          <p className="mt-5 text-lg leading-relaxed text-muted">
            Memory fades fast right after you learn something, then more slowly. Read it once and most of it is gone within a
            week. Each well-timed revision flattens that curve, so the gaps between revisions get longer and longer.
          </p>
          <p className="mt-4 text-lg leading-relaxed text-muted">
            The hard part isn't revising. It's knowing <em className="font-semibold text-fg not-italic">what</em> to revise and <em className="font-semibold text-fg not-italic">when</em>.
            That's the part Retain does for you.
          </p>
        </Reveal>

        <div ref={ref} data-in={seen} className="rounded-lg border border-border bg-surface p-5 shadow-card">
          <svg viewBox="0 0 600 290" className="w-full" role="img" aria-label="Chart: without revision memory decays to almost nothing; with Retain's timed revisions it stays high">
            <g className="stroke-border" strokeWidth="1">
              {[40, 100, 160, 220].map((y) => <line key={y} x1="40" x2="580" y1={y} y2={y} strokeDasharray="3 5" />)}
              <line x1="40" x2="580" y1="260" y2="260" className="stroke-fg/30" />
            </g>
            <text x="40" y="22" className="fill-muted" fontSize="11" fontWeight="600">100% remembered</text>
            <text x="40" y="280" className="fill-muted" fontSize="11" fontWeight="600">Day 1</text>
            <text x="580" y="280" textAnchor="end" className="fill-muted" fontSize="11" fontWeight="600">Day 30</text>

            <path pathLength="1" className="draw stroke-danger" fill="none" strokeWidth="3" strokeLinecap="round" d="M40 50 C 90 150, 150 205, 580 240" />
            <path
              pathLength="1" className="draw stroke-ok" fill="none" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"
              style={{ '--d': '500ms' } as React.CSSProperties}
              d="M40 50 Q 70 110 120 118 L 120 50 Q 170 96 235 104 L 235 50 Q 320 84 410 90 L 410 50 Q 490 70 580 74"
            />
            {[120, 235, 410].map((x, i) => (
              <g key={x} className="marker" style={{ '--d': `${1100 + i * 450}ms` } as React.CSSProperties}>
                <circle cx={x} cy="50" r="7" className="fill-hl stroke-fg" strokeWidth="2" />
              </g>
            ))}
            <text x="120" y="38" textAnchor="middle" className="fill-fg" fontSize="10" fontWeight="700">revise</text>
            <text x="235" y="38" textAnchor="middle" className="fill-fg" fontSize="10" fontWeight="700">revise</text>
            <text x="410" y="38" textAnchor="middle" className="fill-fg" fontSize="10" fontWeight="700">revise</text>
          </svg>
          <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs font-semibold">
            <span className="flex items-center gap-2"><span className="h-[3px] w-5 rounded bg-danger" />Without revision</span>
            <span className="flex items-center gap-2"><span className="h-[3px] w-5 rounded bg-ok" />With timed revisions</span>
          </div>
        </div>
      </div>
    </section>
  )
}

/* ---------- how it works ---------- */

function How() {
  const steps = [
    { n: '1', icon: FolderTree, title: 'Log what you studied', body: 'Add a topic under a subject, jot a few notes, add tags. Topics can nest as deep as you like: Biology › Cells › Mitochondria.' },
    { n: '2', icon: CalendarClock, title: 'Retain plans your revisions', body: 'The moment you save, it schedules your next reviews. Open Home or Schedule to see what is due today and what is coming this week.' },
    { n: '3', icon: Repeat, title: 'Revise, rate, repeat', body: 'Recall it, check your notes, tell Retain how it went. Good recall pushes the next review further out. A miss brings it back sooner.' },
  ]
  return (
    <section id="how" className="scroll-mt-20 border-y border-border bg-surface-2/60 py-20 lg:py-28">
      <div className="mx-auto max-w-6xl px-5">
        <Reveal className="mx-auto max-w-2xl text-center">
          <Eyebrow>How it works</Eyebrow>
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Three steps. About two minutes a day.</h2>
        </Reveal>
        <div className="relative mt-14 grid gap-6 md:grid-cols-3">
          <div aria-hidden className="absolute top-[34px] right-[16%] left-[16%] hidden border-t-2 border-dashed border-border md:block" />
          {steps.map((s, i) => (
            <Reveal key={s.n} delay={i * 120}>
              <div className="group relative h-full rounded-lg border border-border bg-surface p-6 shadow-card transition-all hover:-translate-y-1 hover:border-fg/30">
                <div className="mb-5 flex items-center gap-3">
                  <span className="relative z-10 grid size-[34px] place-items-center rounded-md bg-primary text-sm font-extrabold text-primary-fg">{s.n}</span>
                  <s.icon className="size-5 text-accent transition-transform group-hover:scale-110" />
                </div>
                <h3 className="text-lg font-bold">{s.title}</h3>
                <p className="mt-2 leading-relaxed text-muted">{s.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ---------- features ---------- */

const FEATURES = [
  { icon: Layers, title: 'Subjects and nested topics', body: 'Organise by subject, then break topics into sub-topics as deep as you need. Colour-coded subjects keep it scannable.' },
  { icon: Tags, title: 'Tags and notes', body: 'Tag topics (exam, chapter 8, interview) and keep your own notes next to each one. Tags are searchable and filterable.' },
  { icon: CalendarClock, title: 'Schedule', body: 'A week-by-week view of every revision that is overdue, due today and coming up, with a workload chart and one-tap "revised".' },
  { icon: CalendarDays, title: 'Calendar', body: 'See your whole month at a glance. Jump to any day to check what you studied and what is due.' },
  { icon: BarChart3, title: 'Insights', body: 'A 52-week activity heatmap, streaks, and how your recall holds up over time, so progress feels real.' },
  { icon: Timer, title: 'Per-topic timeline', body: 'Every topic keeps a history: when you first studied it, each revision and how it went.' },
  { icon: CloudOff, title: 'Local-first, works offline', body: 'Your data lives in your browser first, so every screen is instant and nothing breaks when the Wi-Fi does.' },
  { icon: RefreshCw, title: 'Syncs across devices', body: 'Sign in on your phone and laptop with the same email and your topics follow you. Edits merge safely in the background.' },
  { icon: Download, title: 'Import and export', body: 'Download everything as a file whenever you like, and bring it back later. Your notes are never locked in.' },
  { icon: Keyboard, title: 'Built for speed', body: 'Press N for a new topic. In a revision session, Space reveals your notes and 1–4 rate your recall.' },
  { icon: Moon, title: 'Light and dark', body: 'A calm paper-and-ink look that follows your system theme, or pick one yourself.' },
  { icon: Eye, title: 'Calm by design', body: 'No feeds, no gamified noise. Just what is due and a clear way to get through it.' },
]

function Features() {
  return (
    <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20 lg:py-28">
      <Reveal className="mx-auto max-w-2xl text-center">
        <Eyebrow>Features</Eyebrow>
        <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Everything you need to make learning stick.</h2>
        <p className="mt-4 text-lg text-muted">Small, focused and fast. No clutter between you and your next revision.</p>
      </Reveal>
      <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((f, i) => (
          <Reveal key={f.title} delay={(i % 3) * 90}>
            <div className="group h-full rounded-lg border border-border bg-surface p-5 transition-all hover:-translate-y-1 hover:border-fg/30 hover:shadow-card">
              <span className="mb-4 grid size-10 place-items-center rounded-md bg-accent-soft text-accent transition-colors group-hover:bg-hl group-hover:text-hl-fg">
                <f.icon className="size-5" />
              </span>
              <h3 className="font-bold">{f.title}</h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{f.body}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  )
}

/* ---------- scheduling ---------- */

function Scheduling() {
  const [ref, seen] = useInView<HTMLDivElement>()
  const days = [1, 3, 7, 14, 30, 60, 120]
  return (
    <section id="scheduling" className="scroll-mt-20 border-y border-border bg-surface-2/60 py-20 lg:py-28">
      <div className="mx-auto max-w-6xl px-5">
        <Reveal className="mx-auto max-w-2xl text-center">
          <Eyebrow>Scheduling</Eyebrow>
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Your revision rhythm, your choice.</h2>
          <p className="mt-4 text-lg text-muted">Pick the smart one, or the simple one. Switch any time in Settings.</p>
        </Reveal>
        <div className="mt-14 grid gap-6 lg:grid-cols-2">
          <Reveal>
            <div className="h-full rounded-lg border border-border bg-surface p-6 shadow-card">
              <span className="inline-flex items-center gap-1.5 rounded-[4px] bg-hl px-2.5 py-1 text-xs font-bold text-hl-fg"><Brain className="size-3.5" /> Adaptive · FSRS</span>
              <h3 className="mt-4 text-xl font-extrabold">Learns how <em className="not-italic underline decoration-hl decoration-4 underline-offset-2">you</em> forget</h3>
              <p className="mt-2 leading-relaxed text-muted">
                Uses FSRS, a modern open-source memory model that is more accurate than classic fixed schedules. Each time you
                rate a topic (forgot, hard, good or easy), it recomputes the best moment to bring it back.
              </p>
              <ul className="mt-4 space-y-2 text-[15px]">
                {['Easy topics drift further apart', 'Shaky ones come back sooner', 'Fewer wasted reviews for the same retention'].map((t) => (
                  <li key={t} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-ok" />{t}</li>
                ))}
              </ul>
            </div>
          </Reveal>
          <Reveal delay={120}>
            <div ref={ref} className="h-full rounded-lg border border-border bg-surface p-6 shadow-card">
              <span className="inline-flex items-center gap-1.5 rounded-[4px] bg-accent-soft px-2.5 py-1 text-xs font-bold text-accent"><Repeat className="size-3.5" /> Fixed intervals</span>
              <h3 className="mt-4 text-xl font-extrabold">Predictable and in your control</h3>
              <p className="mt-2 leading-relaxed text-muted">
                Prefer a plain rhythm? Revise after a set number of days. Start with the default below or edit the list to match your own plan.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-2" aria-label="Default intervals in days">
                {days.map((d, i) => (
                  <span key={d} className="flex items-center gap-2">
                    <span
                      className={cn('rounded-md border border-border bg-bg px-3 py-1.5 text-sm font-bold transition-all duration-500', seen ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0')}
                      style={{ transitionDelay: `${i * 140}ms` }}
                    >
                      {d}<span className="ml-0.5 text-xs font-medium text-muted">d</span>
                    </span>
                    {i < days.length - 1 && <ArrowRight className={cn('size-3.5 text-muted transition-opacity duration-500', seen ? 'opacity-100' : 'opacity-0')} style={{ transitionDelay: `${i * 140 + 80}ms` }} />}
                  </span>
                ))}
              </div>
              <p className="mt-4 text-sm text-muted">Study a topic today, and its first revisions land after 1, 3, 7, 14 days and so on.</p>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}

/* ---------- local-first ---------- */

function Privacy() {
  const points = [
    { icon: Zap, title: 'Instant', body: 'Screens read from your device, not from a server far away.' },
    { icon: CloudOff, title: 'Offline friendly', body: 'Keep studying on a train or a plane. Changes sync when you are back online.' },
    { icon: Download, title: 'Yours to take', body: 'One click exports all your data. Delete your account and everything on the server goes with it.' },
  ]
  return (
    <section className="mx-auto max-w-6xl px-5 py-20 lg:py-28">
      <div className="grid items-center gap-12 lg:grid-cols-[0.9fr_1.1fr]">
        <Reveal>
          <Eyebrow>Local-first</Eyebrow>
          <h2 className="text-3xl leading-tight font-extrabold tracking-tight sm:text-4xl">Fast because your data lives with you.</h2>
          <p className="mt-5 text-lg leading-relaxed text-muted">
            Retain keeps your topics on your own device and quietly syncs them to your account, so you can use them anywhere
            without waiting on the network. Sign-in is a six-digit code sent to your email. No password to forget or leak.
          </p>
        </Reveal>
        <div className="grid gap-4">
          {points.map((p, i) => (
            <Reveal key={p.title} delay={i * 100}>
              <div className="flex gap-4 rounded-lg border border-border bg-surface p-5 transition-all hover:-translate-y-0.5 hover:shadow-card">
                <span className="grid size-10 shrink-0 place-items-center rounded-md bg-hl text-hl-fg"><p.icon className="size-5" /></span>
                <div>
                  <h3 className="font-bold">{p.title}</h3>
                  <p className="mt-1 text-[15px] leading-relaxed text-muted">{p.body}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ---------- FAQ ---------- */

const FAQ = [
  { q: 'What does it cost?', a: 'Retain is a young personal project and is free to use for now. Whatever happens later, your data stays yours: you can export everything from Settings at any time.' },
  { q: 'What is spaced repetition?', a: 'A study method where you revise something just before you would forget it, then wait longer each time. It is one of the best-researched ways to make memories last, and it takes far less time than re-reading.' },
  { q: 'Do I have to use flashcards?', a: 'No. You log topics with your own notes. In a revision session you try to recall the topic first, then check your notes and rate how it went.' },
  { q: 'Will it work without internet?', a: 'Yes. Your data is stored in your browser first, so you can keep logging and revising offline. It syncs when you are back online.' },
  { q: 'How do I sign in?', a: 'Enter your email and we send a six-digit code that expires in 10 minutes. There is no password. The same email on another device brings all your topics with it.' },
  { q: 'Can I take my data with me?', a: 'Any time. Settings has an export that downloads everything, plus an import to restore it. You can also delete your account to remove your data from the server.' },
]

function Faq() {
  const [open, setOpen] = useState<number | null>(0)
  return (
    <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-5 py-20 lg:py-28">
      <Reveal className="text-center">
        <Eyebrow>FAQ</Eyebrow>
        <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Questions, answered.</h2>
      </Reveal>
      <div className="mt-10 space-y-3">
        {FAQ.map((f, i) => {
          const isOpen = open === i
          return (
            <Reveal key={f.q} delay={i * 50}>
              <div className={cn('rounded-lg border bg-surface transition-colors', isOpen ? 'border-fg/30' : 'border-border')}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpen(isOpen ? null : i)}
                  className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left font-semibold"
                >
                  {f.q}
                  <ChevronDown className={cn('size-5 shrink-0 text-muted transition-transform duration-300', isOpen && 'rotate-180')} />
                </button>
                <div className={cn('grid transition-all duration-300', isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
                  <div className="overflow-hidden">
                    <p className="px-5 pb-5 leading-relaxed text-muted">{f.a}</p>
                  </div>
                </div>
              </div>
            </Reveal>
          )
        })}
      </div>
    </section>
  )
}

/* ---------- CTA + footer ---------- */

function Cta() {
  return (
    <section className="px-5 pb-20 lg:pb-28">
      <Reveal>
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-xl bg-primary px-6 py-16 text-center text-primary-fg sm:px-12">
          <div aria-hidden className="pointer-events-none absolute inset-0 opacity-20 [background-image:radial-gradient(currentColor_1px,transparent_1px)] [background-size:22px_22px]" />
          <div className="relative">
            <h2 className="mx-auto max-w-2xl text-3xl leading-tight font-extrabold tracking-tight sm:text-5xl">
              The best time to start revising was last week. The next best is <span className="rounded-[4px] bg-hl px-2 text-hl-fg">today.</span>
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-lg opacity-80">Sign in with your email in under a minute and log your first topic.</p>
            <Link to="/login" className="mt-8 inline-flex h-12 items-center gap-2 rounded-md bg-hl px-7 text-base font-bold text-hl-fg transition-all hover:-translate-y-0.5 hover:brightness-95">
              Get started <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      </Reveal>
    </section>
  )
}

function Footer() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 py-8 text-sm text-muted sm:flex-row">
        <Logo className="text-base text-fg" />
        <p>Study today. Remember tomorrow. Retain forever.</p>
        <Link to="/login" className="font-semibold text-fg hover:underline">Sign in</Link>
      </div>
    </footer>
  )
}

export function LandingPage() {
  useEffect(() => {
    document.title = 'Retain: spaced-repetition revision tracker'
  }, [])
  return (
    <div className="min-h-full bg-bg">
      <Nav />
      <main>
        <Hero />
        <Marquee />
        <CurveSection />
        <How />
        <Features />
        <Scheduling />
        <Privacy />
        <Faq />
        <Cta />
      </main>
      <Footer />
    </div>
  )
}
