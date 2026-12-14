import { Archive, ArchiveRestore, ChevronDown, ChevronRight, Layers, MoreHorizontal, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSettings, useSubjects, useTopics } from '@/db/hooks'
import { deleteSubject, deleteTopic, setArchived } from '@/db/repo'
import { StatusBadge, SubjectDot } from '@/features/common'
import { SubjectDialog } from '@/features/SubjectDialog'
import { useToday } from '@/features/hooks'
import { useTopicEditor } from '@/features/TopicEditor'
import { dueStatus } from '@/domain/stats'
import type { Subject, Topic } from '@/domain/types'
import { cn } from '@/lib/cn'
import { Badge, Button, Card, EmptyState, IconButton, Menu, PageHeader, PageLoader, Segmented, Select, TextInput, useConfirm, useToast } from '@/ui'

type Filter = 'all' | 'due' | 'overdue' | 'upcoming' | 'archived'

export function TopicsPage() {
  const topics = useTopics()
  const subjects = useSubjects()
  const settings = useSettings()
  const today = useToday()
  const openEditor = useTopicEditor()
  const confirm = useConfirm()
  const toast = useToast()

  const [subjectId, setSubjectId] = useState<string>('all')
  const [query, setQuery] = useState('')
  const [tag, setTag] = useState('all')
  const [filter, setFilter] = useState<Filter>('all')
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const [dialog, setDialog] = useState<{ open: boolean; subject: Subject | null }>({ open: false, subject: null })

  const allTags = useMemo(() => [...new Set((topics ?? []).flatMap((t) => t.tags))].sort(), [topics])

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (t: Topic) => {
      if (subjectId !== 'all' && t.subjectId !== subjectId) return false
      if (tag !== 'all' && !t.tags.includes(tag)) return false
      if (filter === 'archived') return t.archived
      if (t.archived) return false
      if (filter !== 'all' && dueStatus(t, today) !== (filter === 'due' ? 'due' : filter)) return false
      if (q && !`${t.title} ${t.description} ${t.answer ?? ''} ${t.tags.join(' ')}`.toLowerCase().includes(q)) return false
      return true
    }
  }, [subjectId, tag, filter, query, today])

  // A topic is visible if it matches, or if any descendant does (so the path to it stays shown).
  const visible = useMemo(() => {
    const set = new Set<string>()
    const byId = new Map((topics ?? []).map((t) => [t.id, t]))
    for (const t of topics ?? []) {
      if (!matches(t)) continue
      let cur: Topic | undefined = t
      while (cur && !set.has(cur.id)) {
        set.add(cur.id)
        cur = cur.parentId ? byId.get(cur.parentId) : undefined
      }
    }
    return set
  }, [topics, matches])

  if (!topics || !subjects || !settings) return <PageLoader />

  const searching = query.trim() !== '' || tag !== 'all' || filter !== 'all'
  const counts = new Map<string, number>()
  topics.forEach((t) => counts.set(t.subjectId, (counts.get(t.subjectId) ?? 0) + 1))
  const shownSubjects = subjects.filter((s) => (subjectId === 'all' || s.id === subjectId) && topics.some((t) => t.subjectId === s.id && visible.has(t.id)))

  const toggle = (id: string) => setCollapsed((c) => (c.has(id) ? new Set([...c].filter((x) => x !== id)) : new Set(c).add(id)))

  const remove = async (t: Topic) => {
    const ok = await confirm({ title: `Delete “${t.title}”?`, description: 'This also deletes its subtopics and revision history.', confirmLabel: 'Delete', danger: true })
    if (ok) {
      await deleteTopic(t.id)
      toast({ title: 'Topic deleted' })
    }
  }

  const renderNodes = (subject: Subject, parentId: string | null, depth: number) =>
    topics
      .filter((t) => t.subjectId === subject.id && t.parentId === parentId && visible.has(t.id))
      .sort((a, b) => a.createdAt - b.createdAt)
      .map((t) => {
        const kids = topics.filter((k) => k.parentId === t.id && visible.has(k.id))
        const open = !collapsed.has(t.id) || searching
        return (
          <div key={t.id}>
            <div className="group flex items-center gap-2 rounded-xl py-2 pr-2 hover:bg-surface-2" style={{ paddingLeft: 8 + depth * 22 }}>
              <button
                type="button"
                aria-label={open ? 'Collapse' : 'Expand'}
                aria-expanded={kids.length ? open : undefined}
                disabled={!kids.length}
                onClick={() => toggle(t.id)}
                className={cn('grid size-6 shrink-0 cursor-pointer place-items-center rounded-xl text-muted hover:bg-border', !kids.length && 'invisible')}
              >
                {open ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
              </button>
              <Link to={`/topics/${t.id}`} className="min-w-0 flex-1">
                <span className={cn('block truncate text-sm font-medium', !matches(t) && 'text-muted')}>{t.title}</span>
                {t.tags.length > 0 && <span className="block truncate text-xs text-muted">{t.tags.map((x) => `#${x}`).join('  ')}</span>}
              </Link>
              <span className="hidden sm:block"><StatusBadge topic={t} day={today} /></span>
              <Menu
                label={`Actions for ${t.title}`}
                trigger={<IconButton label={`Actions for ${t.title}`} className="size-8"><MoreHorizontal className="size-4" /></IconButton>}
                items={[
                  { label: 'Edit', icon: <Pencil className="size-4" />, onSelect: () => openEditor({ topic: t }) },
                  { label: 'Add subtopic', icon: <Plus className="size-4" />, onSelect: () => openEditor({ subjectId: t.subjectId, parentId: t.id }) },
                  { label: t.archived ? 'Restore' : 'Archive', icon: t.archived ? <ArchiveRestore className="size-4" /> : <Archive className="size-4" />, onSelect: () => void setArchived(t.id, !t.archived) },
                  { label: 'Delete', icon: <Trash2 className="size-4" />, danger: true, onSelect: () => void remove(t) },
                ]}
              />
            </div>
            {kids.length > 0 && open && <div>{renderNodes(subject, t.id, depth + 1)}</div>}
          </div>
        )
      })

  return (
    <>
      <PageHeader
        title="Topics"
        subtitle={`${topics.length} topics across ${subjects.length} ${subjects.length === 1 ? 'subject' : 'subjects'}`}
        actions={<Button icon={<Plus className="size-4" />} onClick={() => setDialog({ open: true, subject: null })}>New subject</Button>}
      />

      <div className="grid gap-5 lg:grid-cols-[240px_1fr]">
        <aside className="hidden lg:block">
          <Card className="sticky top-24 !p-2">
            <SubjectButton active={subjectId === 'all'} onClick={() => setSubjectId('all')} label="All topics" count={topics.length} icon={<Layers className="size-4 text-muted" />} />
            {subjects.map((s) => (
              <div key={s.id} className="group relative">
                <SubjectButton active={subjectId === s.id} onClick={() => setSubjectId(s.id)} label={s.name} count={counts.get(s.id) ?? 0} icon={<SubjectDot subject={s} />} />
                <div className="absolute top-1/2 right-9 -translate-y-1/2 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100">
                  <Menu
                    label={`Actions for subject ${s.name}`}
                    trigger={<IconButton label={`Actions for subject ${s.name}`} className="size-7"><MoreHorizontal className="size-4" /></IconButton>}
                    items={[
                      { label: 'Rename or recolour', icon: <Pencil className="size-4" />, onSelect: () => setDialog({ open: true, subject: s }) },
                      { label: 'Add topic here', icon: <Plus className="size-4" />, onSelect: () => openEditor({ subjectId: s.id }) },
                      {
                        label: 'Delete subject',
                        icon: <Trash2 className="size-4" />,
                        danger: true,
                        onSelect: async () => {
                          if (await confirm({ title: `Delete “${s.name}”?`, description: `Its ${counts.get(s.id) ?? 0} topics will be deleted too.`, confirmLabel: 'Delete', danger: true })) {
                            await deleteSubject(s.id)
                            if (subjectId === s.id) setSubjectId('all')
                            toast({ title: 'Subject deleted' })
                          }
                        },
                      },
                    ]}
                  />
                </div>
              </div>
            ))}
          </Card>
        </aside>

        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap gap-2">
            <div className="min-w-48 flex-1">
              <TextInput aria-label="Search topics" leading={<Search className="size-4" />} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search titles, answers and tags…" />
            </div>
            <div className="w-full sm:w-44 lg:hidden">
              <Select label="Subject" value={subjectId} onChange={setSubjectId} options={[{ value: 'all', label: 'All subjects' }, ...subjects.map((s) => ({ value: s.id, label: s.name }))]} />
            </div>
            <div className="w-full sm:w-44">
              <Select label="Tag" value={tag} onChange={setTag} options={[{ value: 'all', label: 'All tags' }, ...allTags.map((t) => ({ value: t, label: `#${t}` }))]} />
            </div>
          </div>
          <div className=" overflow-x-auto">
            <Segmented<Filter>
              label="Status filter"
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'all', label: 'All' },
                { value: 'due', label: 'Due today' },
                { value: 'overdue', label: 'Overdue' },
                { value: 'upcoming', label: 'Upcoming' },
                { value: 'archived', label: 'Archived' },
              ]}
            />
          </div>

          {subjects.length === 0 ? (
            <EmptyState icon={<Layers className="size-6" />} title="No subjects yet" description="Subjects are your own folders — create one, then add topics inside it." action={<Button variant="primary" onClick={() => setDialog({ open: true, subject: null })}>Create a subject</Button>} />
          ) : shownSubjects.length === 0 ? (
            <EmptyState
              icon={<Search className="size-6" />}
              title={searching ? 'Nothing matches' : 'No topics here yet'}
              description={searching ? 'Try a different search or clear the filters.' : 'Add your first topic to this view.'}
              action={searching ? <Button onClick={() => (setQuery(''), setTag('all'), setFilter('all'))}>Clear filters</Button> : <Button variant="primary" onClick={() => openEditor({ subjectId: subjectId === 'all' ? undefined : subjectId })}>Add topic</Button>}
            />
          ) : (
            shownSubjects.map((s) => (
              <Card key={s.id} className="!p-2">
                <div className="flex items-center justify-between px-3 py-2">
                  <h2 className="flex items-center gap-2 text-sm font-semibold"><SubjectDot subject={s} />{s.name}</h2>
                  <Badge tone="idle">{counts.get(s.id) ?? 0}</Badge>
                </div>
                {renderNodes(s, null, 0)}
              </Card>
            ))
          )}
        </div>
      </div>

      <SubjectDialog open={dialog.open} onOpenChange={(o) => setDialog((d) => ({ ...d, open: o }))} subject={dialog.subject} />
    </>
  )
}

function SubjectButton({ active, onClick, label, count, icon }: { active: boolean; onClick: () => void; label: string; count: number; icon: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active}
      className={cn('flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium', active ? 'bg-accent-soft text-accent' : 'hover:bg-surface-2')}
    >
      {icon}
      <span className="flex-1 truncate">{label}</span>
      <span className="text-xs text-muted tabular-nums">{count}</span>
    </button>
  )
}
