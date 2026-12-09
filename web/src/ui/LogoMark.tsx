import { cn } from '@/lib/cn'

/** The Retain mark: a bold R with a yellow highlighter stroke, on a charcoal tile. Matches public/favicon.svg. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn('shrink-0', className)} role="img" aria-label="Retain">
      <rect width="64" height="64" rx="14" fill="#2a2723" />
      <rect x="11" y="39" width="42" height="10" rx="2" fill="#f6d86b" />
      <path d="M22 47V17h13a9.5 9.5 0 0 1 0 19H22M34 36l10 11" fill="none" stroke="#f7f5f0" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
