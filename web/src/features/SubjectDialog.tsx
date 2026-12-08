import { Check } from 'lucide-react'
import { useState } from 'react'
import { Button, Field, Modal, TextInput } from '@/ui'
import { useSubjects } from '@/db/hooks'
import { addSubject, updateSubject } from '@/db/repo'
import { cn } from '@/lib/cn'
import type { Subject } from '@/domain/types'
import { COLOR_KEYS, SUBJECT_COLORS } from './common'

export function SubjectDialog({
  open,
  onOpenChange,
  subject,
  onSaved,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  subject?: Subject | null
  onSaved?: (s: { id: string }) => void
}) {
  return (
    <Modal open={open} onOpenChange={onOpenChange} title={subject ? 'Edit subject' : 'New subject'} description="Subjects are the top-level folders for your topics.">
      {open && <SubjectForm key={subject?.id ?? 'new'} subject={subject ?? null} onDone={(s) => (onSaved?.(s), onOpenChange(false))} />}
    </Modal>
  )
}

function SubjectForm({ subject, onDone }: { subject: Subject | null; onDone: (s: { id: string }) => void }) {
  const [name, setName] = useState(subject?.name ?? '')
  const existing = useSubjects()
  const [color, setColor] = useState(subject?.color ?? COLOR_KEYS[(existing?.length ?? 0) % COLOR_KEYS.length])
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const save = async () => {
    if (saving) return // ignore double-clicks / repeated Enter while the write is in flight
    if (!name.trim()) return setError('Give the subject a name.')
    setSaving(true)
    if (subject) {
      await updateSubject(subject.id, { name: name.trim(), color })
      onDone(subject)
    } else {
      onDone(await addSubject(name, color))
    }
  }

  return (
    <form
      className="space-y-5 pb-4"
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
    >
      <Field label="Name" error={error} htmlFor="subject-name">
        <TextInput id="subject-name" autoFocus value={name} maxLength={60} onChange={(e) => (setName(e.target.value), setError(null))} placeholder="e.g. Organic Chemistry" />
      </Field>
      <Field label="Colour">
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Subject colour">
          {COLOR_KEYS.map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={color === k}
              aria-label={k}
              onClick={() => setColor(k)}
              className={cn('grid size-9 cursor-pointer place-items-center rounded-[4px] transition-transform hover:scale-110', color === k && 'ring-2 ring-fg ring-offset-2 ring-offset-surface')}
              style={{ background: SUBJECT_COLORS[k] }}
            >
              {color === k && <Check className="size-4 text-white" />}
            </button>
          ))}
        </div>
      </Field>
      <div className="flex justify-end">
        <Button type="submit" variant="primary" loading={saving}>
          {subject ? 'Save changes' : 'Create subject'}
        </Button>
      </div>
    </form>
  )
}
