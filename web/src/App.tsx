import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider, hasCachedUser, useAuth } from '@/api/auth'
import { WakeScreen } from '@/features/WakeScreen'
import { SyncProvider } from '@/db/sync'
import { Shell } from '@/features/Shell'
import { ConfirmProvider, PageLoader, ToastProvider } from '@/ui'
import { LoginPage } from '@/pages/Login'
import { LandingPage } from '@/pages/Landing'
import { DashboardPage } from '@/pages/Dashboard'

// Heavier pages load on demand.
const TopicsPage = lazy(() => import('@/pages/Topics').then((m) => ({ default: m.TopicsPage })))
const TopicDetailPage = lazy(() => import('@/pages/TopicDetail').then((m) => ({ default: m.TopicDetailPage })))
const RevisePage = lazy(() => import('@/pages/Revise').then((m) => ({ default: m.RevisePage })))
const SchedulePage = lazy(() => import('@/pages/Schedule').then((m) => ({ default: m.SchedulePage })))
const CalendarPage = lazy(() => import('@/pages/Calendar').then((m) => ({ default: m.CalendarPage })))
const AnalyticsPage = lazy(() => import('@/pages/Analytics').then((m) => ({ default: m.AnalyticsPage })))
const SettingsPage = lazy(() => import('@/pages/Settings').then((m) => ({ default: m.SettingsPage })))

function Protected() {
  const { status } = useAuth()
  const { pathname } = useLocation()
  // Visitors who never signed in here get the landing page at once: it doesn't need the server.
  if (status === 'loading') return pathname === '/' && !hasCachedUser() ? <LandingPage /> : <WakeScreen />
  if (status === 'anon') return pathname === '/' ? <LandingPage /> : <Navigate to="/login" replace />
  return (
    <SyncProvider>
      <Shell>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route index element={<DashboardPage />} />
            <Route path="topics" element={<TopicsPage />} />
            <Route path="topics/:id" element={<TopicDetailPage />} />
            <Route path="revise" element={<RevisePage />} />
            <Route path="schedule" element={<SchedulePage />} />
            <Route path="calendar" element={<CalendarPage />} />
            <Route path="analytics" element={<AnalyticsPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </Shell>
    </SyncProvider>
  )
}

export function App() {
  return (
    <ToastProvider>
      <ConfirmProvider>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/*" element={<Protected />} />
          </Routes>
        </AuthProvider>
      </ConfirmProvider>
    </ToastProvider>
  )
}
