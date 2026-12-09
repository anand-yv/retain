# Retain

> Study today. Remember tomorrow. Retain forever.

A personal learning tracker with spaced repetition. Log what you study, organise it into subjects and
nested topics, and Retain tells you what to revise each day — using adaptive **FSRS** scheduling or your own
**fixed intervals**.

## Run it (everything in Docker)

```bash
docker compose up -d --build
```

Open <http://localhost:8080>. Stop with `docker compose down` (data stays in the `retain-pgdata` volume;
`docker compose down -v` erases it).

**Signing in:** by default the login screen shows a "Dev inbox" card containing the code that *would* have been
emailed; click **Use this code**. To send real emails locally, copy `.env.example` to `.env` and fill in the Mailtrap
settings (the Playwright tests need the Dev inbox, so leave those out when running them).

| Container | What | Port |
|-----------|------|------|
| `web`     | nginx serving the React app, proxying `/api` | 8080 |
| `api`     | Spring Boot 3.5 (Java 21): auth + sync | internal 8081 |
| `db`      | Postgres 17 | 127.0.0.1:5433 |

## Develop

```bash
docker compose up -d db                      # just the database
cd server && mvn spring-boot:run             # API on :8081 (set RETAIN_DEV_MAILBOX=true)
cd web && npm install && npm run dev         # app on :5173, proxies /api to :8081
```

Checks:

```bash
cd web    && npm run lint && npm run typecheck && npm test && npm run build
cd server && mvn verify        # integration tests use Testcontainers (needs Docker)
cd web    && npx playwright test   # end-to-end in Chrome; needs `docker compose up -d --build` first
```

## How it works

- **Local-first.** The browser keeps your data in IndexedDB (Dexie) and every screen reads from it, so the app is
  instant and works offline. Changes sync to the server in the background; other devices pull them.
- **Sync model.** Records have a UUID, `updatedAt` and a soft-delete flag. Last write wins per record; revisions are
  append-only. The server stores all record kinds in one JSONB table with a global sequence used as the pull cursor.
- **Auth.** Email one-time code → HttpOnly, SameSite=Lax session cookie. Codes and session tokens are stored hashed;
  codes expire after 10 minutes and allow 5 attempts.
- **Scheduling.** FSRS-6 via [`ts-fsrs`](https://github.com/open-spaced-repetition/ts-fsrs), or a list of fixed day
  offsets (default 1, 3, 7, 14, 30, 60, 120).

## Deploy (free tiers)

Vercel (web) → Render (API, `render.yaml`) → Neon (Postgres), with login codes emailed through Mailtrap.
See [DEPLOY.md](DEPLOY.md) for the step-by-step.

## Not built yet

- Google sign-in (needs OAuth credentials)
- Notifications / reminders
- Image attachments (data model and sync support exist; no UI or upload endpoint)

## Security notes

`RETAIN_DEV_MAILBOX=true` returns login codes in API responses. It exists only so the app is usable without an
email provider; **never enable it on a public server.** The API refuses to start without a mail sender bean, so
turning it off without adding a real sender fails loudly instead of silently breaking login.
