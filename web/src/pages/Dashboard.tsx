import { AlertTriangle, BookOpenCheck, CheckCircle2, Clock, Layers, Play, Sparkles } from 'lucide-react'
import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Heatmap } from '@/features/Heatmap'
import { StatusBadge, SubjectDot, TopicRow } from '@/features/common'
import { useScheduler, useToday } from '@/features/hooks'
import { useTopicEditor } from '@/features/TopicEditor'
import { useReviews, useSettings, useSubjects, useTopics } from '@/db/hooks'
import { loadSampleData } from '@/db/sample'
import { activityByDay, dashboardStats, dueTopics, subjectProgress } from '@/domain/stats'
import { fmtDay, relativeDay } from '@/lib/dates'
import { Button, Card, EmptyState, PageHeader, PageLoader, ProgressBar, useToast, tintChip, type Tint } from '@/ui'

function Tile({ icon, label, value, tint }: { icon: React.ReactNode; label: string; value: number; tint: Tint }) {
  return (
    <Card className="flex items-center gap-4 !p-5">
      <div className={`grid size-12 shrink-0 place-items-center rounded-md ${tintChip[tint]}`}>{icon}</div>
      <div>
        <p className="text-2xl leading-none font-semibold tabular-nums">{value}</p>
        <p className="mt-1 text-[13px] text-muted">{label}</p>
      </div>
    </Card>
  )
}

export function DashboardPage() {
  const topics = useTopics()
  const reviews = useReviews()
  const subjects = useSubjects()
  const settings = useSettings()
  const scheduler = useScheduler()
  const today = useToday()
  const navigate = useNavigate()
  const openEditor = useTopicEditor()
  const toast = useToast()

  const data = useMemo(() => {
    if (!topics || !reviews || !subjects) return null
    return {
      stats: dashboardStats(topics, reviews, today),
      due: dueTopics(topics, today),
      progress: subjectProgress(subjects, topics, reviews, today),
      activity: activityByDay(topics, reviews),
      subjectById: new Map(subjects.map((s) => [s.id, s])),
    }
  }, [topics, reviews, subjects, today])

  if (!data || !settings) return <PageLoader />
  const { stats, due, progress, activity, subjectById } = data

  if (stats.totalTopics === 0) {
    return (
      <>
        <PageHeader title="Welcome to Retain" subtitle="Study today. Remember tomorrow. Retain forever." />
        <EmptyState
          icon={<BookOpenCheck className="size-6" />}
          title="Log your first topic"
          description="Add something you studied and Retain will tell you exactly when to revise it. Or explore with sample data first."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="primary" onClick={() => openEditor()}>Add a topic</Button>
              <Button
                disabled={!scheduler}
                onClick={async () => {
                  const r = await loadSampleData(scheduler!)
                  toast({ title: 'Sample data loaded', description: `${r.topics} topics and ${r.reviews} past revisions.` })
                }}
              >
                Load sample data
              </Button>
            </div>
          }
        />
      </>
    )
  }

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  const pending = due.length

  return (
    <>
      <PageHeader
        title={greeting}
        subtitle={pending ? `${pending} ${pending === 1 ? 'topic needs' : 'topics need'} revising today.` : "You're all caught up. Nice work."}
        actions={
          pending > 0 && (
            <Button variant="primary" icon={<Play className="size-4" />} onClick={() => navigate('/revise')}>
              Start revising ({pending})
            </Button>
          )
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Tile icon={<Layers className="size-5" />} label="Topics studied" value={stats.totalTopics} tint="accent" />
        <Tile icon={<Clock className="size-5" />} label="Due today" value={stats.dueToday} tint="warn" />
        <Tile icon={<CheckCircle2 className="size-5" />} label="Done today" value={stats.completedToday} tint="ok" />
        <Tile icon={<AlertTriangle className="size-5" />} label="Overdue" value={stats.overdue} tint="danger" />
      </div>

      <div className="mt-6 grid items-stretch gap-6 lg:grid-cols-2">
      <Card>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-semibold">Needs revising</h2>
          {pending > 6 && <Link to="/revise" className="text-sm font-medium text-accent">See all {pending}</Link>}
        </div>
        {pending === 0 ? (
          <p className="flex items-center gap-2 py-6 text-sm text-muted"><Sparkles className="size-4 text-accent" /> Nothing due. Add a new topic or relax.</p>
        ) : (
          due.slice(0, 6).map((t) => <TopicRow key={t.id} topic={t} subject={subjectById.get(t.subjectId)} />)
        )}
      </Card>
      <Card>
        <h2 className="mb-3 font-semibold">Subject progress</h2>
        {progress.length === 0 ? (
          <p className="text-sm text-muted">Create a subject to see progress.</p>
        ) : (
          <ul className="max-h-72 space-y-4 overflow-y-auto pr-1">
            {progress.map((p) => (
              <li key={p.subject.id}>
                <div className="mb-1.5 flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 font-medium"><SubjectDot subject={p.subject} />{p.subject.name}</span>
                  <span className="text-xs text-muted tabular-nums">{p.reviewed}/{p.total} reviewed</span>
                </div>
                <ProgressBar label={`${p.subject.name} progress`} value={p.total ? p.reviewed / p.total : 0} />
                <p className="mt-1 text-xs text-muted">
                  {p.recall === null ? 'No revisions yet' : `${Math.round(p.recall * 100)}% recalled well`}
                  {p.overdue > 0 && <span className="text-danger"> · {p.overdue} overdue</span>}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card>
        <h2 className="mb-3 font-semibold">Coming up · next 7 days</h2>
        {stats.upcoming.length === 0 ? (
          <p className="py-6 text-sm text-muted">No revisions scheduled this week.</p>
        ) : (
          stats.upcoming.slice(0, 6).map((t) => (
            <TopicRow key={t.id} topic={t} subject={subjectById.get(t.subjectId)} trailing={<span className="text-xs whitespace-nowrap text-muted">{relativeDay(t.dueOn!, today)} · {fmtDay(t.dueOn!, 'EEE d')}</span>} />
          ))
        )}
      </Card>
      <Card>
        <h2 className="mb-3 font-semibold">Recently studied</h2>
        {stats.recent.slice(0, 5).map((t) => (
          <div key={t.id} className="flex items-center justify-between gap-3 rounded-xl px-3 py-2 hover:bg-surface-2">
            <Link to={`/topics/${t.id}`} className="min-w-0">
              <p className="truncate text-sm font-medium">{t.title}</p>
              <p className="text-xs text-muted">{relativeDay(t.studiedOn, today)}</p>
            </Link>
            <StatusBadge topic={t} day={today} />
          </div>
        ))}
      </Card>
      </div>

      <Card className="mt-6">
        <h2 className="mb-4 font-semibold">Learning activity</h2>
        <Heatmap activity={activity} weekStart={settings.weekStart} />
      </Card>
    </>
  )
}
