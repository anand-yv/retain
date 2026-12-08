import { X } from 'lucide-react'
import { useState } from 'react'
import { Button, NumberStepper } from '@/ui'
import { normalizeIntervals } from '@/domain/scheduler'
import { DEFAULT_INTERVALS } from '@/domain/types'

/** Edit a list of revision offsets, in days after the study day. */
export function IntervalEditor({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }) {
  const [draft, setDraft] = useState(() => (value.length ? value[value.length - 1] + 30 : 1))
  const add = () => {
    onChange(normalizeIntervals([...value, draft]))
    setDraft(Math.min(3650, draft + 30))
  }
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5" role="list" aria-label="Revision days">
        {value.map((n) => (
          <span key={n} role="listitem" className="inline-flex items-center gap-1 rounded-[4px] bg-accent-soft py-1 pr-1.5 pl-3 text-sm font-medium text-accent">
            Day {n}
            <button
              type="button"
              aria-label={`Remove day ${n}`}
              disabled={value.length <= 1}
              onClick={() => onChange(value.filter((x) => x !== n))}
              className="grid size-5 cursor-pointer place-items-center rounded-[4px] hover:bg-accent/20 disabled:cursor-not-allowed disabled:opacity-30"
            >
              <X className="size-3" />
            </button>
          </span>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <NumberStepper label="Interval days" value={draft} onChange={setDraft} min={1} max={3650} suffix="days" />
        <Button size="md" variant="soft" onClick={add}>
          Add interval
        </Button>
        <Button size="md" variant="ghost" onClick={() => onChange(DEFAULT_INTERVALS)}>
          Reset
        </Button>
      </div>
    </div>
  )
}
