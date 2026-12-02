# 05: Daily Cron Bounded Saran Generation

**What to build:** Automatic **Saran** generation at the end of the daily `/api/cron/fetch` job, processing a small bounded batch of unprocessed (`pending`) **Articles** within the remaining serverless execution budget without ever disrupting **Feed** collection or reprocessing already-processed **Articles**.

**Blocked by:** 01: Single-Article Saran Generation & Detail View

**Status:** ready-for-agent

- [ ] After active **Feeds** are collected in `/api/cron/fetch`, the Cron handler processes a small bounded batch of `pending` **Articles** (strictly `saranStatus = 'pending'`, e.g., up to 3–5 **Articles**) and includes **Saran** batch counts in the Cron JSON summary.
- [ ] On `429` / `RESOURCE_EXHAUSTED` or time-budget exhaustion, the Cron **Saran** step stops cleanly, leaving remaining **Articles** as `pending` and still returning HTTP 200 for the completed **Fetch Runs**.
- [ ] Cron tests using the injected `generateSaran` seam verify bounded batching, `pending`-only selection, and clean stop on `429`.
