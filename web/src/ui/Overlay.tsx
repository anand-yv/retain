import * as AD from '@radix-ui/react-alert-dialog'
import * as D from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { Button } from './Button'

/** Centered modal on desktop, bottom sheet on small screens. */
export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  wide,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  wide?: boolean
}) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="anim-fade fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px]" />
        <D.Content
          className={cn(
            'anim-slide-up fixed z-50 flex max-h-[92dvh] flex-col border border-border bg-surface shadow-pop outline-none',
            'inset-x-0 bottom-0 rounded-t-3xl sm:inset-auto sm:top-1/2 sm:left-1/2 sm:w-full sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl',
            wide ? 'sm:max-w-2xl' : 'sm:max-w-lg',
          )}
        >
          <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-3">
            <div>
              <D.Title className="text-lg font-semibold">{title}</D.Title>
              {description ? (
                <D.Description className="mt-0.5 text-sm text-muted">{description}</D.Description>
              ) : (
                <D.Description className="sr-only">{title}</D.Description>
              )}
            </div>
            <D.Close aria-label="Close" className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-xl text-muted hover:bg-surface-2">
              <X className="size-4" />
            </D.Close>
          </div>
          <div className=" flex-1 overflow-y-auto px-6 py-2">{children}</div>
          {footer && <div className="flex justify-end gap-2 border-t border-line px-6 py-4">{footer}</div>}
        </D.Content>
      </D.Portal>
    </D.Root>
  )
}

/** Side panel that slides in from the right (bottom sheet look on mobile). */
export function SidePanel({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="anim-fade fixed inset-0 z-50 bg-black/30" />
        <D.Content className="anim-slide-right fixed top-0 right-0 z-50 flex h-full w-full max-w-md flex-col border-l border-border bg-surface shadow-pop outline-none">
          <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
            <div>
              <D.Title className="text-lg font-semibold">{title}</D.Title>
              {description ? (
                <D.Description className="text-sm text-muted">{description}</D.Description>
              ) : (
                <D.Description className="sr-only">{title}</D.Description>
              )}
            </div>
            <D.Close aria-label="Close" className="grid size-8 cursor-pointer place-items-center rounded-xl text-muted hover:bg-surface-2">
              <X className="size-4" />
            </D.Close>
          </div>
          <div className=" flex-1 overflow-y-auto p-5">{children}</div>
        </D.Content>
      </D.Portal>
    </D.Root>
  )
}

// ───────── promise-based confirmation (replaces window.confirm)

interface ConfirmOptions {
  title: string
  description?: string
  confirmLabel?: string
  danger?: boolean
}
type ConfirmFn = (o: ConfirmOptions) => Promise<boolean>
const ConfirmCtx = createContext<ConfirmFn | null>(null)

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [opts, setOpts] = useState<ConfirmOptions | null>(null)
  const resolver = useRef<((v: boolean) => void) | null>(null)

  const confirm = useCallback<ConfirmFn>((o) => {
    setOpts(o)
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve
    })
  }, [])
  const settle = (v: boolean) => {
    resolver.current?.(v)
    resolver.current = null
    setOpts(null)
  }

  return (
    <ConfirmCtx.Provider value={confirm}>
      {children}
      <AD.Root open={!!opts} onOpenChange={(o) => !o && settle(false)}>
        <AD.Portal>
          <AD.Overlay className="anim-fade fixed inset-0 z-[80] bg-black/45 backdrop-blur-[2px]" />
          <AD.Content className="anim-pop fixed top-1/2 left-1/2 z-[80] w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-surface p-6 shadow-pop outline-none">
            <AD.Title className="text-lg font-semibold">{opts?.title}</AD.Title>
            <AD.Description className="mt-1.5 text-sm text-muted">{opts?.description ?? 'This cannot be undone.'}</AD.Description>
            <div className="mt-6 flex justify-end gap-2">
              <AD.Cancel asChild>
                <Button variant="secondary">Cancel</Button>
              </AD.Cancel>
              <AD.Action asChild>
                <Button variant={opts?.danger ? 'danger' : 'primary'} onClick={() => settle(true)}>
                  {opts?.confirmLabel ?? 'Confirm'}
                </Button>
              </AD.Action>
            </div>
          </AD.Content>
        </AD.Portal>
      </AD.Root>
    </ConfirmCtx.Provider>
  )
}

export function useConfirm(): ConfirmFn {
  const v = useContext(ConfirmCtx)
  if (!v) throw new Error('useConfirm must be used inside ConfirmProvider')
  return v
}
