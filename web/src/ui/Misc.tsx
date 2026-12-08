import * as DM from '@radix-ui/react-dropdown-menu'
import * as Sw from '@radix-ui/react-switch'
import * as TG from '@radix-ui/react-toggle-group'
import * as Tip from '@radix-ui/react-tooltip'
import { Loader2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export function Card({ className, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('rounded-md border border-border bg-surface p-5 shadow-card', className)} {...rest}>
      {children}
    </div>
  )
}

/** Soft coloured square used behind icons. */
export type Tint = 'accent' | 'ok' | 'warn' | 'danger' | 'idle'
export const tintChip: Record<Tint, string> = {
  accent: 'bg-accent-soft text-accent',
  ok: 'bg-ok-soft text-ok',
  warn: 'bg-warn-soft text-warn',
  danger: 'bg-danger-soft text-danger',
  idle: 'bg-idle-soft text-idle',
}

type Tone = 'accent' | 'ok' | 'warn' | 'danger' | 'idle'
const toneCls: Record<Tone, string> = {
  accent: 'bg-accent-soft text-accent',
  ok: 'bg-ok-soft text-ok',
  warn: 'bg-warn-soft text-warn',
  danger: 'bg-danger-soft text-danger',
  idle: 'bg-idle-soft text-idle',
}
export function Badge({ tone = 'idle', icon, children, className }: { tone?: Tone; icon?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-[4px] border border-current/20 px-2 py-0.5 text-xs font-semibold whitespace-nowrap', toneCls[tone], className)}>
      {icon}
      {children}
    </span>
  )
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('size-5 animate-spin text-accent', className)} aria-label="Loading" />
}

export function PageLoader() {
  return (
    <div className="grid min-h-[40vh] place-items-center">
      <Spinner className="size-7" />
    </div>
  )
}

export function EmptyState({ icon, title, description, action }: { icon: ReactNode; title: string; description: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-md border border-dashed border-border bg-surface px-6 py-12 text-center">
      <div className="mb-3 grid size-12 place-items-center rounded-md bg-hl text-hl-fg">{icon}</div>
      <h3 className="font-semibold">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-muted">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function ProgressBar({ value, tone = 'accent', label }: { value: number; tone?: 'accent' | 'ok'; label: string }) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100)
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-[3px] bg-surface-2">
      <div className={cn('h-full transition-all', tone === 'ok' ? 'bg-ok' : 'bg-accent')} style={{ width: `${pct}%` }} />
    </div>
  )
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-[28px] leading-tight font-extrabold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  )
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string; icon?: ReactNode }[]
  label: string
  className?: string
}) {
  return (
    <TG.Root
      type="single"
      value={value}
      onValueChange={(v) => v && onChange(v as T)}
      aria-label={label}
      className={cn('inline-flex rounded-md border border-border bg-surface p-0.5', className)}
    >
      {options.map((o) => (
        <TG.Item
          key={o.value}
          value={o.value}
          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[4px] px-3 text-[13px] font-semibold text-muted transition-colors hover:text-fg data-[state=on]:bg-primary data-[state=on]:text-primary-fg"
        >
          {o.icon}
          {o.label}
        </TG.Item>
      ))}
    </TG.Root>
  )
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <Sw.Root
      checked={checked}
      onCheckedChange={onChange}
      aria-label={label}
      className="relative h-6 w-11 shrink-0 cursor-pointer rounded-[5px] border border-border bg-surface-2 transition-colors data-[state=checked]:bg-primary"
    >
      <Sw.Thumb className="block size-[18px] translate-x-[2px] rounded-[3px] bg-fg data-[state=checked]:bg-primary-fg transition-transform data-[state=checked]:translate-x-[22px]" />
    </Sw.Root>
  )
}

export function Tooltip({ text, children }: { text: string; children: ReactNode }) {
  return (
    <Tip.Provider delayDuration={250}>
      <Tip.Root>
        <Tip.Trigger asChild>{children}</Tip.Trigger>
        <Tip.Portal>
          <Tip.Content sideOffset={6} className="anim-pop z-[95] max-w-60 rounded-xl bg-fg px-2.5 py-1.5 text-xs text-bg shadow-pop">
            {text}
          </Tip.Content>
        </Tip.Portal>
      </Tip.Root>
    </Tip.Provider>
  )
}

export interface MenuItem {
  label: string
  icon?: ReactNode
  onSelect: () => void
  danger?: boolean
}
export function Menu({ trigger, items, label }: { trigger: ReactNode; items: MenuItem[]; label: string }) {
  return (
    <DM.Root>
      <DM.Trigger asChild aria-label={label}>
        {trigger}
      </DM.Trigger>
      <DM.Portal>
        <DM.Content align="end" sideOffset={6} className="anim-pop z-[70] min-w-44 rounded-xl border border-border bg-surface p-1 shadow-pop">
          {items.map((it) => (
            <DM.Item
              key={it.label}
              onSelect={it.onSelect}
              className={cn(
                'flex cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-sm outline-none',
                it.danger ? 'text-danger data-[highlighted]:bg-danger-soft' : 'data-[highlighted]:bg-accent-soft data-[highlighted]:text-accent',
              )}
            >
              {it.icon}
              {it.label}
            </DM.Item>
          ))}
        </DM.Content>
      </DM.Portal>
    </DM.Root>
  )
}
