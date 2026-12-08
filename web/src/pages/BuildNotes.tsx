/**
 * TEMPORARY PAGE — a running log of what was built and how.
 *
 * To remove it, delete this file and then:
 *   1. the `BuildNotesPage` lazy import + <Route path="build-notes"> in src/App.tsx
 *   2. the <RailLink to="/build-notes" …> line (and FlaskConical import if unused) in src/features/Shell.tsx
 * Nothing else depends on it.
 */
import { Badge, Card, PageHeader } from '@/ui'

type Status = 'done' | 'deferred'
interface Item {
  what: string
  how: string
  status?: Status
}
interface Group {
  title: string
  items: Item[]
}

const GROUPS: Group[] = [
  {
    title: 'Architecture',
    items: [
      { what: 'Three Docker containers', how: 'docker-compose.yml runs Postgres 17, the Spring Boot API and an nginx container that serves the built React app and proxies /api to the API, so the browser only ever talks to one origin (no CORS, cookies stay first-party).' },
      { what: 'Local-first data', how: 'The browser keeps a full copy of your data in IndexedDB (Dexie), one database per account. Every screen reads from it, so the app is instant and works offline. Pages never wait on the network.' },
      { what: 'Sync across devices', how: 'Each record has a UUID, updatedAt and a soft-delete timestamp. Edits are flagged "dirty" and pushed to POST /api/sync/push; the client pulls changes since its cursor from GET /api/sync/pull. Conflicts: last write wins per record. Revisions are append-only log entries, so two devices can never overwrite each other\'s history.' },
      { what: 'Generic sync table', how: 'The server stores every record kind (subjects, topics, reviews, plans, settings, attachments) in one table: (user_id, kind, id) with a JSONB payload and a global sequence number used as the pull cursor. New record types need no server migration.' },
    ],
  },
  {
    title: 'Accounts & verification',
    items: [
      { what: 'Email one-time code', how: 'POST /api/auth/request creates a 6-digit code (stored only as a SHA-256 hash, 10-minute expiry, max 5 attempts, rate-limited per email). POST /api/auth/verify checks it, creates the account on first use and sets an HttpOnly, SameSite=Lax session cookie. The session token is random and stored hashed.' },
      { what: 'Dummy inbox', how: 'No real email is sent. While retain.dev-mailbox=true the API returns the message it "would have sent", and the login screen shows it in a Dev inbox card with a "Use this code" button. Swap in a real mail sender later by implementing the MailSender interface.' },
      { what: 'Offline sign-in', how: 'If the server is unreachable, the last signed-in user is read from localStorage so the app still opens with local data.' },
      { what: 'Account deletion', how: 'DELETE /api/account removes the user, sessions and all synced records (ON DELETE CASCADE); the local database is wiped.' },
      { what: 'Google sign-in', how: 'Needs a Google Cloud OAuth client ID and secret, which do not exist yet. Left out rather than shipped as a dead button.', status: 'deferred' },
    ],
  },
  {
    title: 'Scheduling',
    items: [
      { what: 'FSRS (adaptive)', how: 'Uses the open-source ts-fsrs library (FSRS-6) with your target retention, short-term steps off (whole days only) and fuzz off (predictable dates). Studying a topic counts as a first "Good" exposure; each rating then updates its memory state. The full card state is stored on the topic.' },
      { what: 'Fixed intervals', how: 'A list of days after the study date (default 1, 3, 7, 14, 30, 60, 120). Good moves to the next step using the gap between steps from the day you actually revised; Hard repeats the step; Again restarts; Easy skips one step. After the last step the schedule is finished.' },
      { what: 'Per-topic method + manual reschedule', how: 'Every topic carries its own method. You can change it later (the schedule restarts from today, history is kept) or pick any date to reschedule.' },
      { what: 'Tests', how: 'Unit tests (src/domain/*.test.ts) cover the ladder rules, FSRS interval growth, streaks and weekly stats. Backend integration tests run against a real Postgres via Testcontainers (login, code reuse/lockout, sync conflicts, user isolation, CSRF, account deletion). Playwright end-to-end tests (web/e2e) drive the Dockerised app in Chrome: login, create topic, revise with the keyboard, calendar plans, charts, theme persistence, cross-device sync and the mobile layout.' },
    ],
  },
  {
    title: 'Screens',
    items: [
      { what: 'Dashboard', how: 'Stat tiles, Needs revising, Coming up (7 days), Subject progress, Recently studied, and a 52-week activity heatmap. All derived live from the local database by pure functions in domain/stats.ts.' },
      { what: 'Topics', how: 'Subjects sidebar, nested subtopics (parentId), search across title/notes/tags, tag and status filters. A topic stays visible if a descendant matches so you can see where it lives.' },
      { what: 'Topic detail', how: 'Notes, schedule, reschedule, method change, revision history and a timeline: green completed, yellow due today, red overdue, grey upcoming — each also has an icon and text, not colour alone.' },
      { what: 'Revision session', how: 'Shows only the title first so you can recall; Space reveals the notes; 1–4 rate. Buttons preview the next interval. The queue is snapshotted at the start so it does not reshuffle mid-session, and respects the daily limit.' },
      { what: 'Calendar', how: 'Month and week views, subject filter, navigation. Clicking a day opens a side panel with that day\'s overdue/due/completed/studied/scheduled topics plus your own checklist of plans for the day.' },
      { what: 'Insights', how: 'Completion, on-time and recall rates, weekly recall line chart, revisions per week, streaks, 30-day consistency strip, rating mix and subject progress. Charts are hand-written SVG with text alternatives.' },
      { what: 'Settings', how: 'Theme, week start, scheduling defaults, daily limit, sync status, JSON export/import, sample data, delete data, sign out, delete account.' },
    ],
  },
  {
    title: 'UI system',
    items: [
      { what: 'No native form widgets', how: 'Select, date picker, number stepper, tag input, switch, segmented control, dialogs, menus, tooltips and toasts are all custom components in src/ui, built on Radix UI primitives (unstyled, accessible) and styled with our own tokens. alert()/confirm() are replaced by toasts and a promise-based confirm dialog.' },
      { what: 'Themes', how: 'Clean SaaS look: soft neutral surfaces, thin borders, gentle shadows, Inter font and one lavender accent. CSS variables in index.css drive light and dark; a small inline script in index.html applies the saved theme before first to avoid a flash. "System" follows the OS.' },
      { what: 'Responsive', how: 'Compact icon rail on desktop, bottom tab bar on mobile, modals become bottom sheets on small screens.' },
      { what: 'Accessibility', how: 'Keyboard-reachable everything, visible focus rings, ARIA labels/live regions, reduced-motion support, text alternatives for charts and heatmap.' },
    ],
  },
  {
    title: 'Prepared for later',
    items: [
      { what: 'Image attachments', how: 'An "attachments" record kind exists in the schema, local database and sync layer. There is no UI and no upload endpoint yet, so nothing is shown to users.', status: 'deferred' },
      { what: 'Notifications', how: 'Left out of v1 on purpose (web push needs a service worker, an install step on iOS and a server-side scheduler).', status: 'deferred' },
    ],
  },
]

export function BuildNotesPage() {
  return (
    <div className="max-w-4xl">
      <PageHeader title="Build notes" subtitle="What has been implemented and how. Temporary — delete src/pages/BuildNotes.tsx when you no longer need it." />
      <div className="space-y-5">
        {GROUPS.map((g) => (
          <Card key={g.title}>
            <h2 className="mb-3 font-semibold">{g.title}</h2>
            <ul className="divide-y divide-line">
              {g.items.map((it) => (
                <li key={it.what} className="py-3 first:pt-0 last:pb-0">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    {it.what}
                    <Badge tone={it.status === 'deferred' ? 'warn' : 'ok'}>{it.status === 'deferred' ? 'Not yet' : 'Built'}</Badge>
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-muted">{it.how}</p>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </div>
  )
}
