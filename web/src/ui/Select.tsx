import * as RS from '@radix-ui/react-select'
import { Check, ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export interface Option {
  value: string
  label: string
  icon?: ReactNode
}

export function Select({
  value,
  onChange,
  options,
  placeholder = 'Select…',
  label,
  className,
  disabled,
}: {
  value: string | null
  onChange: (v: string) => void
  options: Option[]
  placeholder?: string
  label: string
  className?: string
  disabled?: boolean
}) {
  return (
    <RS.Root value={value ?? undefined} onValueChange={onChange} disabled={disabled}>
      <RS.Trigger
        aria-label={label}
        className={cn(
          'inline-flex h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3 text-sm text-fg',
          'transition-colors focus:outline-none focus: data-[placeholder]:text-muted/70 disabled:opacity-50',
          className,
        )}
      >
        <span className="flex min-w-0 items-center gap-2 truncate">
          <RS.Value placeholder={placeholder} />
        </span>
        <RS.Icon>
          <ChevronDown className="size-4 text-muted" />
        </RS.Icon>
      </RS.Trigger>
      <RS.Portal>
        <RS.Content
          position="popper"
          sideOffset={6}
          className="anim-pop z-[70] max-h-72 min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-xl border border-border bg-surface p-1 shadow-pop"
        >
          <RS.Viewport className=" ">
            {options.map((o) => (
              <RS.Item
                key={o.value}
                value={o.value}
                className="flex cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-sm text-fg outline-none data-[highlighted]:bg-accent-soft data-[highlighted]:text-accent"
              >
                {o.icon}
                <RS.ItemText>{o.label}</RS.ItemText>
                <RS.ItemIndicator className="ml-auto">
                  <Check className="size-4" />
                </RS.ItemIndicator>
              </RS.Item>
            ))}
          </RS.Viewport>
        </RS.Content>
      </RS.Portal>
    </RS.Root>
  )
}
