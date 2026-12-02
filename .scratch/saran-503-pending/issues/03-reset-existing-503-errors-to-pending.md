# 03: Reset existing 503 error Articles to pending via migration

**What to build:** A database migration updates existing **Articles** currently stuck in `error` due to Gemini `503` / `UNAVAILABLE` back to `pending` with cleared error metadata so they are automatically reprocessed on subsequent runs, leaving unrelated `error` **Articles** untouched.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] SQL migration updates `articles` where `saran_status = 'error'` and (`saran_error ILIKE '%503%'` or `saran_error ILIKE '%UNAVAILABLE%'`) to `saran_status = 'pending'`, `saran_error = NULL`, `saran_processed_at = NULL`
- [ ] Unrelated `error` **Articles** (not matching `503` or `UNAVAILABLE`) remain `error`
- [ ] Migration is registered in the Drizzle migration journal and applies cleanly
