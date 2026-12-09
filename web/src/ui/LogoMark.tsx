import { cn } from '@/lib/cn'

/** The Retain mark: a revision loop around a check ("revise it, and it sticks"). Matches public/favicon.svg. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn('shrink-0', className)} role="img" aria-label="Retain">
      <rect width="64" height="64" rx="14" fill="#2a2723" />
      <path d="M45.8 20.4A18 18 0 1 0 45.8 43.6" fill="none" stroke="#f6d86b" strokeWidth="5.5" strokeLinecap="round" />
      <path d="M51 36.6 50.8 47.6 41 40.2Z" fill="#f6d86b" stroke="#f6d86b" strokeWidth="3" strokeLinejoin="round" />
      <path d="M24 32.5l6.5 6.5 11-13" fill="none" stroke="#f7f5f0" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
