import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react'
import { Minus, Plus } from 'lucide-react'
import { cn } from '@/lib/cn'

const control =
  'w-full rounded-xl border border-border bg-surface text-sm text-fg placeholder:text-muted/70 transition-colors ' +
  'focus:outline-none focus: disabled:opacity-50'

export function Field({
  label,
  hint,
  error,
  children,
  htmlFor,
}: {
  label: string
  hint?: string
  error?: string | null
  children: ReactNode
  htmlFor?: string
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-[13px] font-medium text-fg">
        {label}
      </label>
      {children}
      {error ? (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  )
}

interface TextProps extends InputHTMLAttributes<HTMLInputElement> {
  leading?: ReactNode
}
export const TextInput = forwardRef<HTMLInputElement, TextProps>(function TextInput({ className, leading, ...rest }, ref) {
  return (
    <div className="relative">
      {leading && <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted">{leading}</span>}
      <input ref={ref} className={cn(control, 'h-10 px-3', leading && 'pl-9', className)} {...rest} />
    </div>
  )
})

export const TextArea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function TextArea(
  { className, ...rest },
  ref,
) {
  return <textarea ref={ref} className={cn(control, 'min-h-28 resize-y px-3 py-2.5 leading-relaxed', className)} {...rest} />
})

/** Custom numeric stepper — replaces `<input type="number">`. */
export function NumberStepper({
  value,
  onChange,
  min = 0,
  max = 999,
  step = 1,
  suffix,
  label,
}: {
  value: number
  onChange: (n: number) => void
  min?: number
  max?: number
  step?: number
  suffix?: string
  label: string
}) {
  const id = useId()
  const set = (n: number) => onChange(Math.min(max, Math.max(min, Math.round(n * 100) / 100)))
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex h-10 items-center rounded-xl border border-border bg-surface focus-within:"
    >
      <button
        type="button"
        aria-label={`Decrease ${label}`}
        onClick={() => set(value - step)}
        disabled={value <= min}
        className="grid h-full w-9 cursor-pointer place-items-center rounded-l-xl text-muted hover:bg-surface-2 hover:text-fg disabled:opacity-30"
      >
        <Minus className="size-4" />
      </button>
      <span
        id={id}
        role="spinbutton"
        tabIndex={0}
        aria-valuenow={value}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-label={label}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp') {
            e.preventDefault()
            set(value + step)
          } else if (e.key === 'ArrowDown') {
            e.preventDefault()
            set(value - step)
          }
        }}
        className="min-w-14 px-1 text-center text-sm font-medium tabular-nums outline-none"
      >
        {value}
        {suffix && <span className="ml-1 text-xs font-normal text-muted">{suffix}</span>}
      </span>
      <button
        type="button"
        aria-label={`Increase ${label}`}
        onClick={() => set(value + step)}
        disabled={value >= max}
        className="grid h-full w-9 cursor-pointer place-items-center rounded-r-xl text-muted hover:bg-surface-2 hover:text-fg disabled:opacity-30"
      >
        <Plus className="size-4" />
      </button>
    </div>
  )
}
