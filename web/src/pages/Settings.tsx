import { Download, FlaskConical, LogOut, RefreshCw, Trash2, Upload } from 'lucide-react'
import { useRef } from 'react'
import { useAuth } from '@/api/auth'
import { useSync } from '@/db/sync'
import { useSettings } from '@/db/hooks'
import { saveSettings } from '@/db/repo'
import { clearAllData, downloadText, exportBackup, importBackup } from '@/db/backup'
import { loadSampleData } from '@/db/sample'
import { IntervalEditor } from '@/features/IntervalEditor'
import { useScheduler } from '@/features/hooks'
import { normalizeIntervals } from '@/domain/scheduler'
import type { Method } from '@/domain/types'
import { useStartGuide } from '@/features/Guide'
import { setTheme, useTheme, type ThemePref } from '@/lib/theme'
import { Button, Card, NumberStepper, PageHeader, PageLoader, Segmented, useConfirm, useToast } from '@/ui'
import { formatDistanceToNow } from 'date-fns'

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <Card>
      <h2 className="font-semibold">{title}</h2>
      {description && <p className="mt-0.5 mb-4 text-sm text-muted">{description}</p>}
      <div className={description ? '' : 'mt-4'}>{children}</div>
    </Card>
  )
}
const Row = ({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-3.5 first:border-t-0 first:pt-0 last:pb-0">
    <div className="max-w-md">
      <p className="text-sm font-medium">{label}</p>
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
    {children}
  </div>
)

export function SettingsPage() {
  const theme = useTheme()
  const startGuide = useStartGuide()
  const settings = useSettings()
  const scheduler = useScheduler()
  const { user, logout, deleteAccount } = useAuth()
  const { state, lastSyncedAt, syncNow } = useSync()
  const confirm = useConfirm()
  const toast = useToast()
  const fileRef = useRef<HTMLInputElement>(null)

  if (!settings) return <PageLoader />

  const onFile = async (file: File | undefined) => {
    if (!file) return
    try {
      const r = await importBackup(await file.text())
      toast({ title: 'Backup imported', description: `${r.added} added, ${r.updated} updated, ${r.skipped} skipped.` })
    } catch (e) {
      toast({ tone: 'error', title: 'Import failed', description: e instanceof Error ? e.message : undefined })
    }
    if (fileRef.current) fileRef.current.value = ''
  }

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title="Settings" subtitle="Scheduling preferences sync across your devices. Theme stays on this one." />

      <Section title="Appearance">
        <Row label="Theme" hint="Saved on this device only. “System” follows your device.">
          <Segmented<ThemePref> label="Theme" value={theme} onChange={setTheme} options={[{ value: 'system', label: 'System' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} />
        </Row>
        <Row label="Week starts on">
          <Segmented<'0' | '1'> label="Week start" value={String(settings.weekStart) as '0' | '1'} onChange={(v) => void saveSettings({ weekStart: Number(v) as 0 | 1 })} options={[{ value: '1', label: 'Monday' }, { value: '0', label: 'Sunday' }]} />
        </Row>
      </Section>

      <Section title="Scheduling" description="Defaults for new topics. Existing topics keep their own schedule.">
        <Row label="Default method" hint="Adaptive (FSRS) learns from your ratings. Fixed days uses the list below.">
          <Segmented<Method> label="Default method" value={settings.defaultMethod} onChange={(defaultMethod) => void saveSettings({ defaultMethod })} options={[{ value: 'fsrs', label: 'Adaptive (FSRS)' }, { value: 'fixed', label: 'Fixed days' }]} />
        </Row>
        <Row label="Target retention" hint="How likely you want to remember something when it comes up. Higher means more revisions.">
          <NumberStepper label="Target retention" value={Math.round(settings.desiredRetention * 100)} min={70} max={97} suffix="%" onChange={(n) => void saveSettings({ desiredRetention: n / 100 })} />
        </Row>
        <Row label="Daily revision limit" hint="Caps one session so a long break doesn't overwhelm you. 0 means no limit.">
          <NumberStepper label="Daily limit" value={settings.dailyLimit} min={0} max={500} step={5} onChange={(dailyLimit) => void saveSettings({ dailyLimit })} />
        </Row>
        <div className="border-t border-line pt-3.5">
          <p className="text-sm font-medium">Default fixed intervals</p>
          <p className="mb-3 text-xs text-muted">Days after you studied a topic. Suggested: 1, 3, 7, 14, 30, 60, 120.</p>
          <IntervalEditor value={settings.defaultIntervals} onChange={(v) => void saveSettings({ defaultIntervals: normalizeIntervals(v) })} />
        </div>
      </Section>

      <Section title="Sync">
        <Row label={state === 'syncing' ? 'Syncing…' : state === 'offline' ? 'Offline' : state === 'error' ? 'Last sync failed' : 'Up to date'} hint={lastSyncedAt ? `Last synced ${formatDistanceToNow(lastSyncedAt, { addSuffix: true })}` : 'Changes sync automatically when you are online.'}>
          <Button icon={<RefreshCw className={`size-4 ${state === 'syncing' ? 'animate-spin' : ''}`} />} onClick={() => void syncNow()}>Sync now</Button>
        </Row>
      </Section>

      <Section title="Help" description="A quick tour of where everything is.">
        <Button onClick={startGuide}>Show the tour</Button>
      </Section>

      <Section title="Your data" description="Everything lives on this device first, then syncs to your account.">
        <Row label="Export backup" hint="Download all your subjects, topics and history as a JSON file.">
          <Button icon={<Download className="size-4" />} onClick={async () => downloadText(`retain-backup-${new Date().toISOString().slice(0, 10)}.json`, await exportBackup())}>Export</Button>
        </Row>
        <Row label="Import backup" hint="Merges a backup file into your data. Newer records win; nothing is deleted.">
          <>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => void onFile(e.target.files?.[0])} />
            <Button icon={<Upload className="size-4" />} onClick={() => fileRef.current?.click()}>Import</Button>
          </>
        </Row>
        <Row label="Load sample data" hint="Adds example subjects, topics and a revision history so you can explore the charts.">
          <Button
            icon={<FlaskConical className="size-4" />}
            disabled={!scheduler}
            onClick={async () => {
              const r = await loadSampleData(scheduler!)
              toast({ title: 'Sample data loaded', description: `${r.topics} topics, ${r.reviews} past revisions.` })
            }}
          >
            Load samples
          </Button>
        </Row>
        <Row label="Delete all topics and history" hint="Keeps your account and settings.">
          <Button
            variant="danger"
            icon={<Trash2 className="size-4" />}
            onClick={async () => {
              if (await confirm({ title: 'Delete all your data?', description: 'All subjects, topics, revisions and plans will be removed from every device.', confirmLabel: 'Delete everything', danger: true })) {
                await clearAllData()
                toast({ title: 'All data deleted' })
              }
            }}
          >
            Delete data
          </Button>
        </Row>
      </Section>

      <Section title="Account">
        <Row label={user?.email ?? ''} hint="Signed in with an emailed verification code.">
          <Button icon={<LogOut className="size-4" />} onClick={() => void logout()}>Sign out</Button>
        </Row>
        <Row label="Delete account" hint="Permanently removes your account and all synced data from the server.">
          <Button
            variant="danger"
            onClick={async () => {
              if (await confirm({ title: 'Delete your account?', description: 'Your account and every synced record will be permanently erased. Export a backup first if you want to keep anything.', confirmLabel: 'Delete account', danger: true })) {
                try {
                  await deleteAccount()
                } catch (e) {
                  toast({ tone: 'error', title: 'Could not delete account', description: e instanceof Error ? e.message : 'Check your connection and try again.' })
                }
              }
            }}
          >
            Delete account
          </Button>
        </Row>
      </Section>
    </div>
  )
}
