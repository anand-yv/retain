# Retain

> Study today. Remember tomorrow. Retain forever.

A personal learning tracker with spaced repetition. Log what you study, organise it into subjects and
nested topics, and Retain tells you what to revise each day — using adaptive **FSRS** scheduling or your own
**fixed intervals**.

## Environments

Retain has two environments, chosen by the Spring profile `SPRING_PROFILES_ACTIVE`. The same variable names are used
everywhere; only the values differ.

| | **dev** | **prod** |
|---|---|---|
| Where | your machine | Render (API) + Vercel (web) + Neon (database) |
| Server config | `application-dev.yml` | `application-prod.yml` |
| Database | Postgres container, defaults built in | Neon, `DB_URL`/`DB_USER`/`DB_PASSWORD` required |
| Login codes | on-screen "Dev inbox", or real email if configured | emailed through Brevo only |
| Cookies | plain HTTP is fine | `Secure` (HTTPS) |
| Settings live in | `.env` (from `.env.example`) | `.env.prod` locally, Render's Environment page when deployed |
| A missing setting | falls back to a default | the app refuses to start |

### 1. Dev (everyday work)

```bash
cp .env.example .env            # first time only
docker compose up -d --build    # app at http://localhost:8080
docker compose down             # stop (data stays in the retain-pgdata volume; `down -v` erases it)
```

Sign in with any email: the screen shows a "Dev inbox" card with the code; click **Use this code**.
To send real emails while developing, uncomment the Brevo lines in `.env`.

| Container | What | Port |
|-----------|------|------|
| `web`     | nginx serving the React app, proxying `/api` | 8080 |
| `api`     | Spring Boot 3.5 (Java 21): auth + sync | internal 8081 |
| `db`      | Postgres 17 | 127.0.0.1:5433 |

Without Docker for the app itself:

```bash
docker compose up -d db                      # just the database
cd server && mvn spring-boot:run             # API on :8081 (dev profile is the default)
cd web && npm install && npm run dev         # app on :5173, proxies /api to :8081
```

### 2. Prod on your machine (try the real setup before deploying)

Uses the `prod` profile against your real Neon database and sends real emails, so no dev inbox.

```bash
cp .env.prod.example .env.prod  # first time only, then fill in the values
docker compose -f docker-compose.prod.yml up -d --build   # app at http://localhost:8090
docker compose -f docker-compose.prod.yml down
```

It runs beside the dev stack (different ports and project name). Cookies are `Secure`, which Chrome and Firefox
accept on `localhost`; Safari does not, so use Chrome or Firefox here.

### 3. Prod for real (internet)

Vercel + Render + Neon + Brevo. The settings go into Render's Environment page, using the names in
`.env.prod.example`. Step by step in [DEPLOY.md](DEPLOY.md).

### Checks

```bash
cd web    && npm run lint && npm run typecheck && npm test && npm run build
cd server && mvn verify        # integration tests use Testcontainers (needs Docker)
cd web    && npx playwright test   # end-to-end in Chrome; needs the dev stack running with the Dev inbox
                                   # (leave real-email settings out of .env while running it)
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

## Not built yet

- Google sign-in (needs OAuth credentials)
- Notifications / reminders
- Image attachments (data model and sync support exist; no UI or upload endpoint)

## Security notes

`RETAIN_DEV_MAILBOX=true` returns login codes in API responses. It exists only so the app is usable without an
email provider; **never enable it on a public server.** The API refuses to start without a mail sender bean, so
turning it off without adding a real sender fails loudly instead of silently breaking login.
