# 03: Manual Saran POST API

**What to build:** An authenticated HTTP endpoint for the future "kotak saran" web app to record one human-written **Saran**. The caller sends a bearer secret and a JSON body with the Saran text; the endpoint validates it, inserts a Saran with no generated metadata, and returns the created record. Because the caller is a browser app, the endpoint answers CORS preflight and only allows the configured origin. The constant-time bearer verification currently private to the cron route is extracted into a shared helper rather than duplicated.

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] `POST /api/saran` accepts `{ "saran": string }`.
- [ ] The text is trimmed; empty, non-string, or over 2000 characters returns 400.
- [ ] A missing or invalid bearer secret returns 401.
- [ ] A valid request returns 201 `{ id, saran, createdAt }` and inserts exactly one Saran row with no generated metadata.
- [ ] `OPTIONS` preflight returns 204 with allowed methods POST/OPTIONS and allowed headers Authorization/Content-Type.
- [ ] `Access-Control-Allow-Origin` is sent only when the request Origin equals `SARAN_API_ALLOWED_ORIGIN`; `Vary: Origin` is always sent.
- [ ] `SARAN_API_SECRET` and `SARAN_API_ALLOWED_ORIGIN` are appended to `.env`.
- [ ] Cron bearer verification reuses the shared helper and its tests still pass.
- [ ] Duplicate Saran text is accepted.
- [ ] Handler tests cover auth, CORS, preflight, validation, and insert.
