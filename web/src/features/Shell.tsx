import { BarChart3, CalendarClock, CalendarDays, CloudAlert, CloudCheck, CloudOff, FlaskConical, Layers, LayoutDashboard, Loader2, Monitor, Moon, Plus, Settings as Cog, Sparkles, Sun } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '@/api/auth'
import { useSync } from '@/db/sync'
import { useSettings, useTopics } from '@/db/hooks'
import { saveSettings } from '@/db/repo'
import { dueTopics } from '@/domain/stats'
import { cn } from '@/lib/cn'
import { Button, IconButton, Tooltip } from '@/ui'
import { TopicEditorProvider, useTopicEditor } from './TopicEditor'
import { useToday } from './hooks'
import type { ThemePref } from '@/domain/types'

const NAV = [
  { to: '/', label: 'Home', icon: LayoutDashboard, end: true },
  { to: '/topics', label: 'Topics', icon: Layers },
  { to: '/revise', label: 'Revise', icon: Sparkles, badge: true },
  { to: '/schedule', label: 'Schedule', icon: CalendarClock },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/analytics', label: 'Insights', icon: BarChart3 },
] as const

const sideItem = (active: boolean) =>
  cn(
    'relative flex items-center gap-2.5 rounded-[4px] px-2.5 py-1.5 text-[13px] font-bold transition-colors',
    active ? 'bg-primary text-primary-fg' : 'hover:bg-surface-2',
  )

/** Applies the saved theme and follows the OS when set to "system". */
function useApplyTheme(theme: ThemePref | undefined) {
  useEffect(() => {
    if (!theme) return
    localStorage.setItem('retain-theme', theme)
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => document.documentElement.classList.toggle('dark', theme === 'dark' || (theme === 'system' && mq.matches))
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])
}

function SyncIndicator() {
  const { state, syncNow, lastSyncedAt } = useSync()
  const { offline } = useAuth()
  const map = {
    idle: { icon: <CloudCheck className="size-[18px] text-ok" />, text: lastSyncedAt ? 'Synced' : 'Up to date' },
    syncing: { icon: <Loader2 className="size-[18px] animate-spin text-accent" />, text: 'Syncing…' },
    offline: { icon: <CloudOff className="size-[18px] text-muted" />, text: 'Offline — changes are saved on this device and will sync later' },
    error: { icon: <CloudAlert className="size-[18px] text-danger" />, text: 'Sync failed — click to retry' },
  } as const
  const cur = offline && state === 'idle' ? map.offline : map[state]
  return (
    <Tooltip text={cur.text}>
      <IconButton label={cur.text} onClick={() => void syncNow()}>
        {cur.icon}
      </IconButton>
    </Tooltip>
  )
}

function ThemeToggle() {
  const settings = useSettings()
  const theme = settings?.theme ?? 'system'
  const next: ThemePref = theme === 'light' ? 'dark' : theme === 'dark' ? 'system' : 'light'
  const Icon = theme === 'light' ? Sun : theme === 'dark' ? Moon : Monitor
  return (
    <Tooltip text={`Theme: ${theme} (click for ${next})`}>
      <IconButton label={`Theme: ${theme}. Switch to ${next}`} onClick={() => void saveSettings({ theme: next })}>
        <Icon className="size-[18px]" />
      </IconButton>
    </Tooltip>
  )
}

function Frame({ children }: { children: ReactNode }) {
  const openEditor = useTopicEditor()
  const settings = useSettings()
  const topics = useTopics()
  const day = useToday()
  const navigate = useNavigate()
  useApplyTheme(settings?.theme)

  const dueCount = topics ? dueTopics(topics, day).length : 0

  // "n" opens the quick-add dialog from anywhere (unless typing or a dialog is open).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      const typing = el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
      if (e.key === 'n' && !e.metaKey && !e.ctrlKey && !e.altKey && !typing && !document.querySelector('[role="dialog"],[role="alertdialog"]')) {
        e.preventDefault()
        openEditor()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openEditor])


  return (
    <div className="min-h-full">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[232px] flex-col border-r border-border bg-surface px-3 py-4 md:flex" aria-label="Primary">
        <NavLink to="/" className="mb-5 flex items-center gap-2.5 px-2 text-lg font-extrabold tracking-tight" aria-label="Retain home">
          <span className="grid size-8 place-items-center rounded-md bg-accent text-accent-fg">
            <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round"><path d="M6 7h12M6 12h8M6 17h12" /></svg>
          </span>
          RETAIN
        </NavLink>
        <Button variant="soft" className="mb-4 w-full justify-start" icon={<Plus className="size-4" />} onClick={() => openEditor()}>
          New topic <kbd className="ml-auto rounded-[3px] border border-fg/20 px-1.5 text-[11px]">N</kbd>
        </Button>
        <p className="mb-1.5 px-3 text-[11px] font-bold tracking-wider text-muted uppercase">Workspace</p>
        <nav className="flex flex-1 flex-col gap-1">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={'end' in n ? n.end : false} className={({ isActive }) => sideItem(isActive)}>
              <n.icon className="size-[18px]" />
              {n.label}
              {'badge' in n && dueCount > 0 && (
                <span className="ml-auto grid grid min-w-5 place-items-center rounded-[4px] bg-hl px-1 text-[11px] leading-5 font-bold text-hl-fg" aria-label={`${dueCount} due`}>
                  {dueCount > 99 ? '99+' : dueCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="flex flex-col gap-1 border-t border-border pt-3">
          <RailLink to="/build-notes" label="Build notes" icon={FlaskConical} />
          <RailLink to="/settings" label="Settings" icon={Cog} />
        </div>
      </aside>

      <div className="md:pl-[232px]">
        <header className={cn('sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b border-border bg-bg/90 px-4 backdrop-blur md:px-8')}>
          <NavLink to="/" className="flex items-center gap-2 font-extrabold tracking-tight md:invisible">
            <span className="grid size-8 place-items-center rounded-md bg-accent text-accent-fg">
              <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M6 7h12M6 12h8M6 17h12" /></svg>
            </span>
            Retain
          </NavLink>
          <div className="flex items-center gap-1">
            <SyncIndicator />
            <ThemeToggle />
            <IconButton label="Settings" className="md:hidden" onClick={() => navigate('/settings')}>
              <Cog className="size-[18px]" />
            </IconButton>
            <Button variant="primary" icon={<Plus className="size-4" />} onClick={() => openEditor()} className="ml-1 md:hidden">
              <span className="hidden sm:inline">New topic</span>
              <span className="sm:hidden sr-only">New topic</span>
            </Button>
          </div>
        </header>
        <main className="w-full px-4 pt-6 pb-28 md:px-8 md:pb-12">{children}</main>
      </div>

      {/* Mobile tab bar */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden" aria-label="Primary">
        {NAV.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={'end' in n ? n.end : false}
            className={({ isActive }) => cn('relative flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-bold', isActive ? 'text-fg' : 'text-muted')}
          >
            <n.icon className="size-5" />
            {n.label}
            {'badge' in n && dueCount > 0 && <span className="absolute top-1.5 left-1/2 ml-2 size-2 rounded-full bg-danger" aria-label={`${dueCount} due`} />}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}

function RailLink({ to, label, icon: Icon }: { to: string; label: string; icon: typeof Cog }) {
  return (
    <NavLink to={to} className={({ isActive }) => sideItem(isActive)}>
      <Icon className="size-[18px]" />
      {label}
    </NavLink>
  )
}

export function Shell({ children }: { children: ReactNode }) {
  return (
    <TopicEditorProvider>
      <Frame>{children}</Frame>
    </TopicEditorProvider>
  )
}
