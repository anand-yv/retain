import { X } from 'lucide-react'
import { useRef, useState, type KeyboardEvent } from 'react'
import { cn } from '@/lib/cn'

const clean = (s: string) => s.trim().toLowerCase().replace(/\s+/g, '-').replace(/^#/, '').slice(0, 30)

export function TagInput({
  value,
  onChange,
  suggestions = [],
  label,
}: {
  value: string[]
  onChange: (tags: string[]) => void
  suggestions?: string[]
  label: string
}) {
  const [draft, setDraft] = useState('')
  const ref = useRef<HTMLInputElement>(null)

  const add = (raw: string) => {
    const t = clean(raw)
    if (t && !value.includes(t) && value.length < 12) onChange([...value, t])
    setDraft('')
  }
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      add(draft)
    } else if (e.key === 'Backspace' && !draft && value.length) {
      onChange(value.slice(0, -1))
    }
  }
  const shown = suggestions.filter((s) => !value.includes(s) && s.includes(clean(draft))).slice(0, 6)

  return (
    <div>
      <div
        onClick={() => ref.current?.focus()}
        className="flex min-h-10 cursor-text flex-wrap items-center gap-1.5 rounded-xl border border-border bg-surface px-2 py-1.5 transition-colors focus-within:"
      >
        {value.map((t) => (
          <span key={t} className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-2 py-0.5 pr-1 pl-2 text-xs font-semibold text-fg">
            #{t}
            <button
              type="button"
              aria-label={`Remove tag ${t}`}
              onClick={() => onChange(value.filter((x) => x !== t))}
              className="grid size-4 cursor-pointer place-items-center rounded-full hover:bg-accent/20"
            >
              <X className="size-3" />
            </button>
          </span>
        ))}
        <input
          ref={ref}
          value={draft}
          aria-label={label}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKey}
          onBlur={() => draft && add(draft)}
          placeholder={value.length ? '' : 'Add a tag, press Enter'}
          className="min-w-24 flex-1 bg-transparent px-1 text-sm outline-none placeholder:text-muted/70"
        />
      </div>
      {shown.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {shown.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => add(s)}
              className={cn('cursor-pointer rounded-full border border-border px-2 py-0.5 text-xs text-muted hover:border-border hover:text-accent')}
            >
              #{s}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
