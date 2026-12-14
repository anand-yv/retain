import { ArrowRight, Eye, PartyPopper, SkipForward, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useSettings, useSubjects, useTopics } from '@/db/hooks'
import { completeReview } from '@/db/repo'
import { SubjectChip } from '@/features/common'
import { useScheduler, useToday } from '@/features/hooks'
import { previewRatings } from '@/domain/scheduler'
import { dueTopics } from '@/domain/stats'
import { type Rating } from '@/domain/types'
import { cn } from '@/lib/cn'
import { fmtDay, now } from '@/lib/dates'
import { Badge, Button, Card, EmptyState, PageHeader, PageLoader, ProgressBar, Spinner, useToast } from '@/ui'

const ratingStyle: Record<Rating, string> = {
  1: 'border-danger/40 bg-surface text-danger hover:bg-danger-soft',
  2: 'border-warn/40 bg-surface text-warn hover:bg-warn-soft',
  3: 'border-ok/40 bg-surface text-ok hover:bg-ok-soft',
  4: 'border-accent/40 bg-surface text-accent hover:bg-accent-soft',
}

const ratingText: Record<Rating, { title: string; hint: string }> = {
  1: { title: 'Forgot it', hint: "Couldn't recall — revise again soon" },
  2: { title: 'Hard', hint: 'Remembered, but struggled' },
  3: { title: 'Good', hint: 'Remembered it' },
  4: { title: 'Easy', hint: 'Knew it instantly' },
}

const interval = (days: number, finished: boolean) =>
  finished ? 'Done' : days < 30 ? `${days} ${days === 1 ? 'day' : 'days'}` : days < 365 ? `${Math.round(days / 30)} mo` : `${(days / 365).toFixed(1)} yr`

export function RevisePage() {
  const topics = useTopics()
  const subjects = useSubjects()
  const settings = useSettings()
  const scheduler = useScheduler()
  const today = useToday()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const toast = useToast()
  const only = params.get('topic')

  const [queue, setQueue] = useState<string[] | null>(null)
  const [index, setIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [tally, setTally] = useState<Record<Rating, number>>({ 1: 0, 2: 0, 3: 0, 4: 0 })

  // Snapshot the session queue once, so rating a topic doesn't reshuffle what's left.
  if (queue === null && topics && settings) {
    if (only) setQueue(topics.some((t) => t.id === only) ? [only] : [])
    else {
      const list = dueTopics(topics, today).map((t) => t.id)
      setQueue(settings.dailyLimit > 0 ? list.slice(0, settings.dailyLimit) : list)
    }
  }

  const topic = useMemo(() => (queue && topics ? topics.find((t) => t.id === queue[index]) : undefined), [queue, index, topics])
  const previews = useMemo(
    () => (topic && (topic.method === 'fixed' || scheduler) ? previewRatings(topic, scheduler, now()) : null),
    [topic, scheduler],
  )

  const rate = useCallback(
    async (r: Rating) => {
      if (!topic || busy) return
      setBusy(true)
      try {
        await completeReview(topic.id, r, scheduler)
        setTally((t) => ({ ...t, [r]: t[r] + 1 }))
        setRevealed(false)
        setIndex((i) => i + 1)
      } catch (e) {
        toast({ tone: 'error', title: 'Could not save that rating', description: e instanceof Error ? e.message : undefined })
      } finally {
        setBusy(false)
      }
    },
    [topic, busy, scheduler, toast],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (!revealed && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault()
        setRevealed(true)
      } else if (revealed && ['1', '2', '3', '4'].includes(e.key)) void rate(Number(e.key) as Rating)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [revealed, rate])

  if (!queue || !topics || !subjects || !settings) return <PageLoader />

  const total = queue.length
  const done = index >= total

  if (total === 0) {
    const next = topics.filter((t) => !t.archived && t.dueOn && t.dueOn > today).sort((a, b) => (a.dueOn! < b.dueOn! ? -1 : 1))[0]
    return (
      <>
        <PageHeader title="Revise" subtitle="You're all caught up" />
        <EmptyState
          icon={<PartyPopper className="size-6" />}
          title="Nothing to revise right now"
          description={next ? `Your next revision is “${next.title}” on ${fmtDay(next.dueOn!, 'EEEE, MMM d')}.` : 'Add a topic and it will show up here when it is due.'}
          action={<Button variant="primary" onClick={() => navigate('/')}>Back to dashboard</Button>}
        />
      </>
    )
  }

  if (done) {
    const reviewed = Object.values(tally).reduce((a, b) => a + b, 0)
    const tiles: { r: Rating; tone: string }[] = [
      { r: 1, tone: 'bg-danger-soft text-danger' },
      { r: 2, tone: 'bg-warn-soft text-warn' },
      { r: 3, tone: 'bg-ok-soft text-ok' },
      { r: 4, tone: 'bg-accent-soft text-accent' },
    ]
    return (
      <>
        <PageHeader title="Revise" subtitle="Session complete" />
        <Card className="!p-8">
          <div className="flex flex-wrap items-center gap-5">
            <div className="grid size-16 place-items-center rounded-md bg-ok-soft text-ok"><PartyPopper className="size-8" /></div>
            <div className="min-w-0 flex-1">
              <h2 className="text-2xl font-bold tracking-tight">Session complete</h2>
              <p className="mt-1 text-muted">You revised {reviewed} {reviewed === 1 ? 'topic' : 'topics'}. See you tomorrow.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => navigate('/schedule')}>See schedule</Button>
              <Button onClick={() => navigate('/analytics')}>See insights</Button>
              <Button variant="primary" onClick={() => navigate('/')}>Back to dashboard</Button>
            </div>
          </div>
          <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {tiles.map(({ r, tone }) => (
              <div key={r} className="flex items-center gap-4 rounded-md border border-border p-4">
                <span className={`grid size-12 place-items-center rounded-md text-xl font-extrabold tabular-nums ${tone}`}>{tally[r]}</span>
                <div>
                  <p className="text-sm font-semibold">{ratingText[r].title}</p>
                  <p className="text-xs text-muted">{ratingText[r].hint}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </>
    )
  }

  if (!topic) {
    // The topic vanished (deleted on another device) — move on.
    return <div className="grid place-items-center py-20"><Button onClick={() => setIndex((i) => i + 1)}>Skip missing topic</Button></div>
  }

  const subject = subjects.find((s) => s.id === topic.subjectId)
  const remaining = total - index

  const upNext = queue.slice(index + 1, index + 7).map((id) => topics.find((t) => t.id === id)).filter((t) => !!t)
  const skip = () => (setQueue((q) => (q ? [...q.slice(0, index), ...q.slice(index + 1), q[index]] : q)), setRevealed(false))

  return (
    <div>
      <PageHeader
        title="Revise"
        subtitle={`Topic ${index + 1} of ${total} · ${remaining} left today`}
        actions={<Button variant="secondary" icon={<X className="size-4" />} onClick={() => navigate('/')}>End session</Button>}
      />
      <div className="mb-6"><ProgressBar label="Session progress" value={index / total} /></div>

      <div className="grid items-start gap-6 lg:grid-cols-3">
        <Card className="anim-fade flex min-h-[420px] flex-col !p-8 lg:col-span-2" key={topic.id}>
          <div className="mb-4 flex flex-wrap items-center gap-2"><SubjectChip subject={subject} />{topic.tags.slice(0, 3).map((t) => <Badge key={t} tone="idle">#{t}</Badge>)}</div>
          <h2 className="text-3xl leading-tight font-bold tracking-tight">{topic.title}</h2>
          <p className="mt-2 text-sm text-muted">Studied {fmtDay(topic.studiedOn)}</p>
          {topic.description.trim() && <p className="mt-4 text-[17px] leading-relaxed break-words whitespace-pre-wrap">{topic.description}</p>}

          <div className="mt-8 flex items-center gap-2 text-xs font-semibold tracking-wide text-muted uppercase">
            <span className={cn('grid size-5 place-items-center rounded-[4px]', revealed ? 'bg-surface-2' : 'bg-primary text-primary-fg')}>1</span> Recall
            <span className="mx-1 h-px w-6 bg-border" />
            <span className={cn('grid size-5 place-items-center rounded-[4px]', revealed ? 'bg-primary text-primary-fg' : 'bg-surface-2')}>2</span> Check &amp; rate
          </div>

          {!revealed ? (
            <div className="my-auto py-10 text-center">
              <p className="mb-5 text-muted">Try to answer from memory first.</p>
              <Button variant="primary" size="lg" icon={<Eye className="size-5" />} onClick={() => setRevealed(true)}>Show answer <kbd className="ml-2 rounded-[3px] border border-current/30 px-1.5 text-xs">Space</kbd></Button>
            </div>
          ) : (
            <div className="anim-fade mt-5 flex flex-1 flex-col">
              <div className="rounded-md bg-surface-2 p-4">
                <h3 className="mb-1.5 text-xs font-semibold tracking-wide text-muted uppercase">Answer</h3>
                {topic.answer?.trim() ? <p className="text-[15px] leading-relaxed break-words whitespace-pre-wrap">{topic.answer}</p> : <p className="text-muted">No answer added for this topic yet.</p>}
              </div>
              <h3 className="mt-6 mb-3 text-sm font-semibold">How well did you remember it?</h3>
              {!previews ? (
                <div className="grid place-items-center py-4"><Spinner /></div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {([1, 2, 3, 4] as Rating[]).map((r) => (
                    <button
                      key={r}
                      type="button"
                      disabled={busy}
                      onClick={() => void rate(r)}
                      className={cn('flex cursor-pointer flex-col items-start gap-0.5 rounded-md border-2 px-3 py-2.5 text-left transition-colors disabled:cursor-not-allowed', ratingStyle[r])}
                    >
                      <span className="flex w-full items-center justify-between font-semibold">{ratingText[r].title}<kbd className="rounded-[3px] bg-surface-2 px-1.5 text-[10px] font-normal text-muted">{r}</kbd></span>
                      <span className="text-xs text-fg/80">{ratingText[r].hint}</span>
                      <span className="mt-1 text-xs font-medium">See again: {interval(previews[r].intervalDays, previews[r].dueOn === null)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </Card>

        <div className="min-w-0 space-y-6">
          <Card>
            <h3 className="mb-2 font-semibold">How this works</h3>
            <ol className="space-y-1.5 text-sm text-muted">
              <li><span className="font-semibold text-fg">1.</span> Recall the topic from memory.</li>
              <li><span className="font-semibold text-fg">2.</span> Show the answer and compare.</li>
              <li><span className="font-semibold text-fg">3.</span> Pick the answer that fits. Retain schedules the next revision for you — the worse you did, the sooner it returns.</li>
            </ol>
            {remaining > 1 && <Button className="mt-4 w-full" variant="secondary" size="sm" icon={<SkipForward className="size-4" />} onClick={skip}>Skip for now</Button>}
            <p className="mt-3 text-xs text-muted">Keys: <kbd className="rounded-[3px] bg-surface-2 px-1">Space</kbd> show answer, <kbd className="rounded-[3px] bg-surface-2 px-1">1</kbd>–<kbd className="rounded-[3px] bg-surface-2 px-1">4</kbd> rate <ArrowRight className="inline size-3" /></p>
          </Card>

          {upNext.length > 0 && (
            <Card>
              <h3 className="mb-3 font-semibold">Up next</h3>
              <ul className="space-y-2">
                {upNext.map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate">{t.title}</span>
                    <SubjectChip subject={subjects.find((x) => x.id === t.subjectId)} />
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
