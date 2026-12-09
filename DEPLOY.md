# Deploying Retain (free tiers)

```
Browser ──> Vercel (web + /api proxy) ──> Render (Spring Boot API) ──> Neon (Postgres)
                                              └──> Brevo (login-code emails)
```

## Profiles

The API has two Spring profiles, selected with `SPRING_PROFILES_ACTIVE`:

| | `dev` (local, docker compose, `mvn spring-boot:run`) | `prod` (Render) |
|---|---|---|
| Config file | `application-dev.yml` | `application-prod.yml` |
| Database | local Postgres, defaults provided | `DB_URL`/`DB_USER`/`DB_PASSWORD` **required** |
| Login codes | shown on screen (dev inbox) unless real email is configured | emailed through Brevo only |
| Cookies | HTTP is fine | `Secure` (HTTPS only) |
| Missing setting | uses a default | app refuses to start |

The Docker image defaults to `prod`; `docker-compose.yml` sets `dev`. The app also refuses to boot under `prod`
if the dev inbox is on or cookies are not secure.

## Variables the API needs in prod (set in Render, never committed)

| Variable | Value |
|---|---|
| `SPRING_PROFILES_ACTIVE` | `prod` |
| `DB_URL` | `jdbc:postgresql://<neon-host>/<db>?sslmode=require` |
| `DB_USER`, `DB_PASSWORD` | from Neon |
| `RETAIN_ALLOWED_ORIGINS` | your Vercel URL, e.g. `https://retain.vercel.app` |
| `BREVO_API_KEY` | Brevo API key |
| `RETAIN_MAIL_FROM` | sender address verified in Brevo |

Config files: `.env` = dev values for docker compose; `.env.prod` = prod values to test the prod profile locally; both are
ignored by Git. `.env.example` and `.env.prod.example` list every variable. Same variable names in every environment,
different values.

`web/vercel.json` proxies `/api/*` to `https://retain-api-kp5o.onrender.com`; change that host if your Render
service gets a different name.
