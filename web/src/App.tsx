import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider, useAuth } from '@/api/auth'
import { SyncProvider } from '@/db/sync'
import { Shell } from '@/features/Shell'
import { ConfirmProvider, PageLoader, ToastProvider } from '@/ui'
import { LoginPage } from '@/pages/Login'
import { DashboardPage } from '@/pages/Dashboard'

// Heavier pages load on demand.
const TopicsPage = lazy(() => import('@/pages/Topics').then((m) => ({ default: m.TopicsPage })))
const TopicDetailPage = lazy(() => import('@/pages/TopicDetail').then((m) => ({ default: m.TopicDetailPage })))
const RevisePage = lazy(() => import('@/pages/Revise').then((m) => ({ default: m.RevisePage })))
const SchedulePage = lazy(() => import('@/pages/Schedule').then((m) => ({ default: m.SchedulePage })))
const CalendarPage = lazy(() => import('@/pages/Calendar').then((m) => ({ default: m.CalendarPage })))
const AnalyticsPage = lazy(() => import('@/pages/Analytics').then((m) => ({ default: m.AnalyticsPage })))
const SettingsPage = lazy(() => import('@/pages/Settings').then((m) => ({ default: m.SettingsPage })))
const BuildNotesPage = lazy(() => import('@/pages/BuildNotes').then((m) => ({ default: m.BuildNotesPage })))

function Protected() {
  const { status } = useAuth()
  if (status === 'loading') return <PageLoader />
  if (status === 'anon') return <Navigate to="/login" replace />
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
            <Route path="build-notes" element={<BuildNotesPage />} />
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
