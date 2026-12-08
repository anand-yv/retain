import { Activity, CheckCheck, Flame, Layers, Repeat, Target, Timer } from 'lucide-react'
import { useMemo } from 'react'
import { useReviews, useSettings, useSubjects, useTopics } from '@/db/hooks'
import { BarChart, LineChart } from '@/features/charts'
import { SubjectDot } from '@/features/common'
import { useToday } from '@/features/hooks'
import { activityByDay, consistency, overall, subjectProgress, weeklyPerformance } from '@/domain/stats'
import { RATING_LABEL, type Rating } from '@/domain/types'
import { addDaysTo, fmtDay } from '@/lib/dates'
import { Card, PageHeader, PageLoader, ProgressBar, Tooltip, tintChip, type Tint } from '@/ui'
import { cn } from '@/lib/cn'

const pct = (n: number | null) => (n === null ? '—' : `${Math.round(n * 100)}%`)

function Stat({ icon, label, value, hint, tint }: { icon: React.ReactNode; label: string; value: string; hint?: string; tint: Tint }) {
  const body = (
    <Card className="!p-5">
      <div className={`mb-3 grid size-9 place-items-center rounded-md ${tintChip[tint]}`}>{icon}</div>
      <p className="mb-1 text-[13px] text-muted">{label}</p>
      <p className="text-2xl font-semibold tabular-nums">{value}</p>
    </Card>
  )
  return hint ? <Tooltip text={hint}><div tabIndex={0}>{body}</div></Tooltip> : body
}

export function AnalyticsPage() {
  const topics = useTopics()
  const reviews = useReviews()
  const subjects = useSubjects()
  const settings = useSettings()
  const today = useToday()

  const d = useMemo(() => {
    if (!topics || !reviews || !subjects || !settings) return null
    const active = new Set(activityByDay(topics, reviews).keys())
    return {
      all: overall(topics, reviews, today),
      streak: consistency(active, today),
      weeks: weeklyPerformance(reviews, today, 12, settings.weekStart),
      subjects: subjectProgress(subjects, topics, reviews, today),
      ratings: ([1, 2, 3, 4] as Rating[]).map((r) => ({ r, n: reviews.filter((x) => x.rating === r).length })),
      active,
    }
  }, [topics, reviews, subjects, settings, today])

  if (!d || !reviews) return <PageLoader />
  const totalRatings = d.ratings.reduce((s, x) => s + x.n, 0)
  const last30 = Array.from({ length: 30 }, (_, i) => addDaysTo(today, i - 29))
  const labels = d.weeks.map((w) => fmtDay(w.weekStart, 'MMM d'))

  return (
    <>
      <PageHeader title="Insights" subtitle="How much you've studied — and how well you actually remember it." />

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        <Stat icon={<Layers className="size-4" />} tint="accent" label="Topics studied" value={String(d.all.topics)} />
        <Stat icon={<Repeat className="size-4" />} tint="accent" label="Revisions done" value={String(d.all.revisions)} />
        <Stat icon={<CheckCheck className="size-4" />} tint="ok" label="Completion rate" value={pct(d.all.completionRate)} hint="Completed revisions ÷ (completed + due + overdue)." />
        <Stat icon={<Timer className="size-4" />} tint="warn" label="On-time rate" value={pct(d.all.onTimeRate)} hint="Revisions done on or before their scheduled day." />
        <Stat icon={<Target className="size-4" />} tint="accent" label="Recall quality" value={pct(d.all.recall)} hint="Share of revisions you rated Good or Easy." />
        <Stat icon={<Flame className="size-4" />} tint="danger" label="Current streak" value={`${d.streak.current} ${d.streak.current === 1 ? 'day' : 'days'}`} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="font-semibold">Recall quality over time</h2>
          <p className="mb-3 text-sm text-muted">Weekly share of revisions rated Good or Easy.</p>
          <LineChart
            points={d.weeks.map((w, i) => ({ label: labels[i], value: w.recall }))}
            summary={`Recall quality by week for the last 12 weeks. ${d.weeks.filter((w) => w.recall !== null).map((w) => `${labels[d.weeks.indexOf(w)]}: ${pct(w.recall)}`).join(', ') || 'No data yet.'}`}
          />
        </Card>
        <Card>
          <h2 className="font-semibold">Revisions per week</h2>
          <p className="mb-3 text-sm text-muted">How many revisions you completed.</p>
          <BarChart points={d.weeks.map((w, i) => ({ label: labels[i], value: w.reviews }))} summary={`Revisions completed per week: ${d.weeks.map((w, i) => `${labels[i]} ${w.reviews}`).join(', ')}.`} />
        </Card>

        <Card>
          <h2 className="mb-1 flex items-center gap-2 font-semibold"><Activity className="size-4 text-accent" /> Learning consistency</h2>
          <p className="mb-4 text-sm text-muted">Any day you studied or revised counts.</p>
          <div className="mb-4 grid grid-cols-3 gap-3 text-center">
            <div className="rounded-xl bg-surface-2 py-3"><p className="text-xl font-semibold tabular-nums">{d.streak.current}</p><p className="text-xs text-muted">Current streak</p></div>
            <div className="rounded-xl bg-surface-2 py-3"><p className="text-xl font-semibold tabular-nums">{d.streak.longest}</p><p className="text-xs text-muted">Longest streak</p></div>
            <div className="rounded-xl bg-surface-2 py-3"><p className="text-xl font-semibold tabular-nums">{d.streak.activeLast30}/30</p><p className="text-xs text-muted">Active days</p></div>
          </div>
          <div className="flex gap-1" role="img" aria-label={`Activity in the last 30 days: ${d.streak.activeLast30} active days`}>
            {last30.map((day) => <span key={day} className={cn('h-6 flex-1 rounded-xl', d.active.has(day) ? 'bg-accent' : 'bg-surface-2')} />)}
          </div>
          <p className="mt-2 text-xs text-muted">Last 30 days</p>
        </Card>

        <Card>
          <h2 className="mb-3 font-semibold">How you rate your recall</h2>
          {totalRatings === 0 ? <p className="text-sm text-muted">Complete a revision to see this.</p> : (
            <>
              <div className="flex h-4 overflow-hidden rounded-[4px]" role="img" aria-label={d.ratings.map((x) => `${RATING_LABEL[x.r]} ${x.n}`).join(', ')}>
                {d.ratings.map((x) => <div key={x.r} style={{ width: `${(x.n / totalRatings) * 100}%`, background: ['var(--danger)', 'var(--warn)', 'var(--ok)', 'var(--accent)'][x.r - 1] }} />)}
              </div>
              <ul className="mt-4 grid grid-cols-2 gap-2 text-sm">
                {d.ratings.map((x) => (
                  <li key={x.r} className="flex items-center justify-between rounded-xl bg-surface-2 px-3 py-2">
                    <span className="flex items-center gap-2"><span className="size-2.5 rounded-[4px]" style={{ background: ['var(--danger)', 'var(--warn)', 'var(--ok)', 'var(--accent)'][x.r - 1] }} />{RATING_LABEL[x.r]}</span>
                    <span className="tabular-nums text-muted">{x.n} · {pct(x.n / totalRatings)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
      </div>

      <Card className="mt-6">
        <h2 className="mb-4 font-semibold">Subject-wise progress</h2>
        {d.subjects.length === 0 ? <p className="text-sm text-muted">No subjects yet.</p> : (
          <div className="grid gap-x-8 gap-y-5 md:grid-cols-2">
            {d.subjects.map((p) => (
              <div key={p.subject.id}>
                <div className="mb-1.5 flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 font-medium"><SubjectDot subject={p.subject} />{p.subject.name}</span>
                  <span className="text-xs text-muted tabular-nums">{p.reviewed}/{p.total} reviewed · recall {pct(p.recall)}</span>
                </div>
                <ProgressBar label={`${p.subject.name} reviewed share`} value={p.total ? p.reviewed / p.total : 0} />
                {(p.due > 0 || p.overdue > 0) && <p className="mt-1 text-xs text-muted">{p.due > 0 && `${p.due} due today`}{p.due > 0 && p.overdue > 0 && ' · '}{p.overdue > 0 && <span className="text-danger">{p.overdue} overdue</span>}</p>}
              </div>
            ))}
          </div>
        )}
      </Card>
    </>
  )
}
