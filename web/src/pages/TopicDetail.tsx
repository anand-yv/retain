import { Archive, ArchiveRestore, ArrowLeft, CalendarClock, MoreHorizontal, Pencil, Play, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useSettings, useSubjects, useTopic, useTopicReviews, useTopics } from '@/db/hooks'
import { deleteTopic, rescheduleTopic, restartSchedule, setArchived } from '@/db/repo'
import { StatusBadge, SubjectChip, TopicRow } from '@/features/common'
import { IntervalEditor } from '@/features/IntervalEditor'
import { Timeline } from '@/features/Timeline'
import { useScheduler, useToday } from '@/features/hooks'
import { useTopicEditor } from '@/features/TopicEditor'
import { retrievability } from '@/domain/scheduler'
import { RATING_LABEL, type Method, type Rating } from '@/domain/types'
import { fmtDay, now, today as todayFn } from '@/lib/dates'
import { Badge, Button, Card, DatePicker, EmptyState, IconButton, Menu, Modal, PageLoader, Segmented, useConfirm, useToast } from '@/ui'

const ratingTone: Record<Rating, 'danger' | 'warn' | 'ok' | 'accent'> = { 1: 'danger', 2: 'warn', 3: 'ok', 4: 'accent' }

export function TopicDetailPage() {
  const { id } = useParams()
  const topic = useTopic(id)
  const reviews = useTopicReviews(id)
  const subjects = useSubjects()
  const topics = useTopics()
  const settings = useSettings()
  const scheduler = useScheduler()
  const today = useToday()
  const navigate = useNavigate()
  const openEditor = useTopicEditor()
  const confirm = useConfirm()
  const toast = useToast()

  const [pick, setPick] = useState<string | null>(null)
  const [methodOpen, setMethodOpen] = useState(false)

  if (topic === undefined || !subjects || !topics || !settings) return <PageLoader />
  if (topic === null || topic.deletedAt !== null) {
    return <EmptyState icon={<Trash2 className="size-6" />} title="Topic not found" description="It may have been deleted on another device." action={<Button onClick={() => navigate('/topics')}>Back to topics</Button>} />
  }

  const subject = subjects.find((s) => s.id === topic.subjectId)
  const parent = topic.parentId ? topics.find((t) => t.id === topic.parentId) : undefined
  const children = topics.filter((t) => t.parentId === topic.id)
  const recall = retrievability(topic, scheduler, now())
  const needsRevising = !topic.archived && topic.dueOn !== null && topic.dueOn <= today

  return (
    <>
      <Link to="/topics" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-fg"><ArrowLeft className="size-4" /> Topics</Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <SubjectChip subject={subject} />
            {parent && <Link to={`/topics/${parent.id}`} className="text-xs text-muted hover:text-accent">in {parent.title}</Link>}
            <StatusBadge topic={topic} day={today} />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight break-words">{topic.title}</h1>
          {topic.tags.length > 0 && <p className="mt-1.5 flex flex-wrap gap-1.5">{topic.tags.map((t) => <Badge key={t} tone="accent">#{t}</Badge>)}</p>}
        </div>
        <div className="flex items-center gap-2">
          {needsRevising && <Button variant="primary" icon={<Play className="size-4" />} onClick={() => navigate(`/revise?topic=${topic.id}`)}>Revise now</Button>}
          <Button icon={<Pencil className="size-4" />} onClick={() => openEditor({ topic })}>Edit</Button>
          <Menu
            label="More actions"
            trigger={<IconButton label="More actions" variant="secondary"><MoreHorizontal className="size-4" /></IconButton>}
            items={[
              { label: topic.archived ? 'Restore' : 'Archive', icon: topic.archived ? <ArchiveRestore className="size-4" /> : <Archive className="size-4" />, onSelect: () => void setArchived(topic.id, !topic.archived) },
              { label: 'Add subtopic', icon: <Plus className="size-4" />, onSelect: () => openEditor({ subjectId: topic.subjectId, parentId: topic.id }) },
              {
                label: 'Delete',
                icon: <Trash2 className="size-4" />,
                danger: true,
                onSelect: async () => {
                  if (await confirm({ title: `Delete “${topic.title}”?`, description: 'This also deletes its subtopics and revision history.', confirmLabel: 'Delete', danger: true })) {
                    await deleteTopic(topic.id)
                    toast({ title: 'Topic deleted' })
                    navigate('/topics')
                  }
                },
              },
            ]}
          />
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="min-w-0 space-y-5 lg:col-span-2">
          <Card>
            <h2 className="mb-2 font-semibold">Description</h2>
            {topic.description.trim() ? <p className="text-sm leading-relaxed break-words whitespace-pre-wrap">{topic.description}</p> : <p className="text-sm text-muted">No description yet.</p>}
            <h2 className="mt-5 mb-2 border-t border-line pt-4 font-semibold">Answer</h2>
            {topic.answer?.trim() ? <p className="text-sm leading-relaxed break-words whitespace-pre-wrap">{topic.answer}</p> : <p className="text-sm text-muted">No answer yet. Edit the topic to add one.</p>}
          </Card>

          {children.length > 0 && (
            <Card className="!p-3">
              <h2 className="mb-1 px-2 pt-1 font-semibold">Subtopics</h2>
              {children.map((c) => <TopicRow key={c.id} topic={c} />)}
            </Card>
          )}

          <Card>
            <h2 className="mb-3 font-semibold">Revision history</h2>
            {reviews.length === 0 ? (
              <p className="text-sm text-muted">No revisions completed yet.</p>
            ) : (
              <ul className="divide-y divide-line">
                {[...reviews].reverse().map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <span>{fmtDay(r.on, 'EEE, MMM d, yyyy')}</span>
                    <span className="flex items-center gap-3">
                      <span className="hidden text-xs text-muted sm:inline">{r.nextDueOn ? `next ${fmtDay(r.nextDueOn, 'MMM d')}` : 'finished'}</span>
                      <Badge tone={ratingTone[r.rating]}>{RATING_LABEL[r.rating]}</Badge>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="min-w-0 space-y-5">
          <Card>
            <h2 className="mb-3 font-semibold">Schedule</h2>
            <dl className="space-y-2.5 text-sm">
              <Row label="Method"><Badge tone="accent">{topic.method === 'fsrs' ? 'Adaptive (FSRS)' : 'Fixed days'}</Badge></Row>
              <Row label="Studied">{fmtDay(topic.studiedOn)}</Row>
              <Row label="Next revision">{topic.dueOn ? fmtDay(topic.dueOn) : 'Finished'}</Row>
              <Row label="Revisions">{reviews.length}</Row>
              {recall !== null && <Row label="Recall now"><span className="font-medium tabular-nums">{Math.round(recall * 100)}%</span></Row>}
            </dl>
            <div className="mt-4 space-y-2 border-t border-line pt-4">
              <p className="text-[13px] font-medium">Reschedule</p>
              <div className="flex gap-2">
                <DatePicker label="New revision date" value={pick ?? topic.dueOn} onChange={setPick} min={todayFn()} weekStart={settings.weekStart} placeholder="Pick a new date" />
                <Button
                  variant="soft"
                  disabled={!pick || pick === topic.dueOn}
                  icon={<CalendarClock className="size-4" />}
                  onClick={async () => {
                    await rescheduleTopic(topic.id, pick!)
                    toast({ title: 'Rescheduled', description: `Next revision on ${fmtDay(pick!)}.` })
                    setPick(null)
                  }}
                >
                  Set
                </Button>
              </div>
              <Button variant="ghost" size="sm" icon={<RefreshCw className="size-4" />} onClick={() => setMethodOpen(true)}>Change scheduling method</Button>
            </div>
          </Card>

          <Card>
            <h2 className="mb-4 font-semibold">Timeline</h2>
            <Timeline topic={topic} reviews={reviews} />
          </Card>
        </div>
      </div>

      <Modal open={methodOpen} onOpenChange={setMethodOpen} title="Change scheduling method" description="The schedule restarts from today. Your revision history is kept.">
        {methodOpen && <MethodForm key={topic.id} current={topic.method} intervals={topic.intervals.length ? topic.intervals : settings.defaultIntervals} onApply={async (m, iv) => {
          if (m === 'fsrs' && !scheduler) return
          await restartSchedule(topic.id, m, iv, scheduler)
          toast({ title: 'Schedule restarted', description: m === 'fsrs' ? 'Now adaptive.' : 'Now on fixed days.' })
          setMethodOpen(false)
        }} />}
      </Modal>
    </>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}

function MethodForm({ current, intervals, onApply }: { current: Method; intervals: number[]; onApply: (m: Method, iv: number[]) => Promise<void> }) {
  const [m, setM] = useState<Method>(current)
  const [iv, setIv] = useState(intervals)
  const [busy, setBusy] = useState(false)
  return (
    <div className="space-y-5 pb-4">
      <Segmented<Method> label="Method" value={m} onChange={setM} options={[{ value: 'fsrs', label: 'Adaptive (FSRS)' }, { value: 'fixed', label: 'Fixed days' }]} />
      {m === 'fixed' && <IntervalEditor value={iv} onChange={setIv} />}
      <div className="flex justify-end">
        <Button variant="primary" loading={busy} onClick={async () => (setBusy(true), await onApply(m, iv), setBusy(false))}>Restart schedule</Button>
      </div>
    </div>
  )
}
