import { useSyncExternalStore } from 'react'

/** The theme is a per-device UI preference: it lives only in localStorage and is never synced or sent to the server. */
export type ThemePref = 'system' | 'light' | 'dark'

const KEY = 'retain-theme' // also read by public/theme-init.js before first paint
const listeners = new Set<() => void>()
const dark = () => matchMedia('(prefers-color-scheme: dark)')

function read(): ThemePref {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'light' || v === 'dark' ? v : 'system'
  } catch {
    return 'system'
  }
}

let current = read()

function apply() {
  document.documentElement.classList.toggle('dark', current === 'dark' || (current === 'system' && dark().matches))
}

function refresh() {
  apply()
  listeners.forEach((f) => f())
}

export function setTheme(theme: ThemePref) {
  current = theme
  try {
    localStorage.setItem(KEY, theme)
  } catch {
    /* private mode: the choice lasts for this visit only */
  }
  refresh()
}

/** Call once at startup: follows the OS setting and changes made in other tabs. */
export function initTheme() {
  apply()
  dark().addEventListener('change', refresh)
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return
    current = read()
    refresh()
  })
}

function subscribe(f: () => void) {
  listeners.add(f)
  return () => void listeners.delete(f)
}

export const useTheme = () => useSyncExternalStore(subscribe, () => current)
/** Whether the page is currently rendered dark (resolves "system"). */
export const useIsDark = () => useSyncExternalStore(subscribe, () => document.documentElement.classList.contains('dark'))
