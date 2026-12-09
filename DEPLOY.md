# Deploying Retain (free tiers)

```
Browser ──> Vercel (web + /api proxy) ──> Render (Spring Boot API) ──> Neon (Postgres)
                                              └──> Brevo (login-code emails)
```

Environment variables the API reads (set in Render, never committed):

| Variable | Value |
|---|---|
| `DB_URL` | `jdbc:postgresql://<neon-host>/<db>?sslmode=require` |
| `DB_USER`, `DB_PASSWORD` | from Neon |
| `RETAIN_SECURE_COOKIES` | `true` |
| `RETAIN_DEV_MAILBOX` | `false` (the app refuses to start if both this and secure cookies are `true`) |
| `RETAIN_ALLOWED_ORIGINS` | your Vercel URL, e.g. `https://retain.vercel.app` |
| `RETAIN_MAIL_PROVIDER` | `brevo` |
| `BREVO_API_KEY` | Brevo API key |
| `RETAIN_MAIL_FROM` | sender address verified in Brevo |

`web/vercel.json` proxies `/api/*` to `https://retain-api.onrender.com`; change that host if your Render
service gets a different name.
