import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { Plus } from 'lucide-react'
import { Button, DatePicker, Field, Modal, Segmented, Select, TagInput, TextArea, TextInput, useToast } from '@/ui'
import { useSettings, useSubjects, useTopics } from '@/db/hooks'
import { createTopic, updateTopic } from '@/db/repo'
import { today } from '@/lib/dates'
import { DEFAULT_INTERVALS, type Method, type Topic } from '@/domain/types'
import { normalizeIntervals } from '@/domain/scheduler'
import { IntervalEditor } from './IntervalEditor'
import { SubjectDialog } from './SubjectDialog'
import { SubjectDot } from './common'
import { useScheduler } from './hooks'

interface OpenArgs {
  topic?: Topic
  subjectId?: string
  parentId?: string | null
}
const Ctx = createContext<((a?: OpenArgs) => void) | null>(null)
export const useTopicEditor = () => {
  const v = useContext(Ctx)
  if (!v) throw new Error('useTopicEditor must be used inside TopicEditorProvider')
  return v
}

export function TopicEditorProvider({ children }: { children: ReactNode }) {
  const [args, setArgs] = useState<OpenArgs | null>(null)
  const open = useCallback((a: OpenArgs = {}) => setArgs(a), [])
  return (
    <Ctx.Provider value={open}>
      {children}
      <Modal
        open={!!args}
        onOpenChange={(o) => !o && setArgs(null)}
        title={args?.topic ? 'Edit topic' : 'New topic'}
        description={args?.topic ? undefined : 'Log what you just studied — Retain schedules the revisions.'}
        wide
      >
        {args && <TopicForm key={args.topic?.id ?? 'new'} {...args} onDone={() => setArgs(null)} />}
      </Modal>
    </Ctx.Provider>
  )
}

function TopicForm({ topic, subjectId, parentId, onDone }: OpenArgs & { onDone: () => void }) {
  const subjects = useSubjects()
  const topics = useTopics()
  const settings = useSettings()
  const scheduler = useScheduler()
  const toast = useToast()
  const [newSubject, setNewSubject] = useState(false)

  const [title, setTitle] = useState(topic?.title ?? '')
  const [description, setDescription] = useState(topic?.description ?? '')
  const [answer, setAnswer] = useState(topic?.answer ?? '')
  const [subject, setSubject] = useState<string | null>(topic?.subjectId ?? subjectId ?? null)
  const [parent, setParent] = useState<string | null>(topic?.parentId ?? parentId ?? null)
  const [tags, setTags] = useState<string[]>(topic?.tags ?? [])
  const [studiedOn, setStudiedOn] = useState(topic?.studiedOn ?? today())
  const [method, setMethod] = useState<Method | null>(topic?.method ?? null)
  const [intervals, setIntervals] = useState<number[] | null>(topic?.intervals ?? null)
  const [errors, setErrors] = useState<{ title?: string; subject?: string }>({})
  const [saving, setSaving] = useState(false)

  const effMethod: Method = method ?? settings?.defaultMethod ?? 'fsrs'
  const effIntervals = intervals ?? settings?.defaultIntervals ?? DEFAULT_INTERVALS
  const subjectList = subjects ?? []
  const effSubject = subject ?? (subjectList.length === 1 ? subjectList[0].id : null)

  // Parent choices: same subject, excluding this topic and its descendants, indented by depth.
  const parentOptions = useMemo(() => {
    const all = (topics ?? []).filter((t) => t.subjectId === effSubject)
    const banned = new Set<string>()
    if (topic) {
      banned.add(topic.id)
      let grew = true
      while (grew) {
        grew = false
        for (const t of all) {
          if (t.parentId && banned.has(t.parentId) && !banned.has(t.id)) {
            banned.add(t.id)
            grew = true
          }
        }
      }
    }
    const out: { value: string; label: string }[] = []
    const walk = (pid: string | null, depth: number) => {
      for (const t of all.filter((x) => x.parentId === pid).sort((a, b) => a.title.localeCompare(b.title))) {
        if (banned.has(t.id)) continue
        out.push({ value: t.id, label: `${'— '.repeat(depth)}${t.title}` })
        walk(t.id, depth + 1)
      }
    }
    walk(null, 0)
    return [{ value: 'none', label: 'None (top level)' }, ...out]
  }, [topics, effSubject, topic])

  const allTags = useMemo(() => [...new Set((topics ?? []).flatMap((t) => t.tags))].sort(), [topics])
  const scheduleChanged =
    !!topic &&
    (effMethod !== topic.method ||
      studiedOn !== topic.studiedOn ||
      (effMethod === 'fixed' && JSON.stringify(normalizeIntervals(effIntervals)) !== JSON.stringify(topic.intervals)))

  const save = async () => {
    if (saving) return
    const next: typeof errors = {}
    if (!title.trim()) next.title = 'A title is required.'
    if (!effSubject) next.subject = 'Choose or create a subject.'
    setErrors(next)
    if (Object.keys(next).length) return
    if (effMethod === 'fsrs' && !scheduler) return
    setSaving(true)
    try {
      const input = { title, description, answer, subjectId: effSubject!, parentId: parent, tags, studiedOn, method: effMethod, intervals: effIntervals }
      if (topic) await updateTopic(topic.id, input, scheduler)
      else await createTopic(input, scheduler)
      toast({ title: topic ? 'Topic updated' : 'Topic added', description: topic ? undefined : 'Its first revision is scheduled.' })
      onDone()
    } catch (e) {
      toast({ tone: 'error', title: 'Could not save topic', description: e instanceof Error ? e.message : undefined })
      setSaving(false)
    }
  }

  return (
    <>
    <form
      className="space-y-5 pb-4"
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
    >
      <Field label="Title" error={errors.title} htmlFor="topic-title">
        <TextInput id="topic-title" autoFocus value={title} maxLength={140} onChange={(e) => setTitle(e.target.value)} placeholder="What did you study?" />
      </Field>
      <Field label="Description" hint="Shown while you revise, as the question to answer." htmlFor="topic-description">
        <TextArea id="topic-description" rows={2} className="!min-h-16" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What should you be able to explain?" />
      </Field>
      <Field label="Answer" hint="Stays hidden until you choose to show it." htmlFor="topic-answer">
        <TextArea id="topic-answer" value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Key points, definitions, formulas, the solution…" />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Subject" error={errors.subject}>
          <div className="flex gap-2">
            <Select
              label="Subject"
              value={effSubject}
              onChange={(v) => (setSubject(v), setParent(null))}
              placeholder={subjectList.length ? 'Choose a subject' : 'No subjects yet'}
              options={subjectList.map((s) => ({ value: s.id, label: s.name, icon: <SubjectDot subject={s} /> }))}
            />
            <Button variant="soft" className="!px-3" aria-label="New subject" onClick={() => setNewSubject(true)}>
              <Plus className="size-4" />
            </Button>
          </div>
        </Field>
        <Field label="Parent topic">
          <Select label="Parent topic" value={parent ?? 'none'} onChange={(v) => setParent(v === 'none' ? null : v)} options={parentOptions} disabled={!effSubject} />
        </Field>
      </div>

      <Field label="Tags">
        <TagInput label="Tags" value={tags} onChange={setTags} suggestions={allTags} />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Studied on">
          <DatePicker label="Studied on" value={studiedOn} onChange={setStudiedOn} max={today()} weekStart={settings?.weekStart} />
        </Field>
        <Field label="Scheduling" hint={effMethod === 'fsrs' ? 'Adapts to how well you remember.' : 'Revise on fixed days after you studied.'}>
          <Segmented<Method>
            label="Scheduling method"
            value={effMethod}
            onChange={setMethod}
            options={[
              { value: 'fsrs', label: 'Adaptive (FSRS)' },
              { value: 'fixed', label: 'Fixed days' },
            ]}
          />
        </Field>
      </div>

      {effMethod === 'fixed' && (
        <Field label="Revision days" hint="Days after the study date. Rating a revision Again restarts the list; Easy skips one step.">
          <IntervalEditor value={effIntervals} onChange={setIntervals} />
        </Field>
      )}
      {scheduleChanged && (
        <p className="rounded-xl bg-warn-soft px-3 py-2 text-sm text-warn" role="status">
          Saving will restart this topic's schedule from the study date. Past revisions stay in its history.
        </p>
      )}

      <div className="flex items-center justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={saving} disabled={effMethod === 'fsrs' && !scheduler}>
          {topic ? 'Save changes' : 'Add topic'}
        </Button>
      </div>
    </form>
    {/* Outside the <form>: React events bubble through portals, which would submit this form too. */}
    <SubjectDialog
      open={newSubject}
      onOpenChange={setNewSubject}
      onSaved={(s) => {
        setSubject(s.id)
        setParent(null)
      }}
    />
    </>
  )
}

