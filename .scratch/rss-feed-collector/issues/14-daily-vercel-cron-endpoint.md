# 14: Daily Vercel Cron endpoint (/api/cron/fetch)

**What to build:** Implement the `/api/cron/fetch` endpoint and `vercel.json` daily cron schedule (`0 0 * * *` UTC) so all active **Feeds** are automatically refetched once per day.

**Blocked by:** 07: Feed collection, deduplication, & Fetch Run server functions

**Status:** ready-for-agent

- [ ] Rejects requests without a valid `Authorization: Bearer $CRON_SECRET` header with HTTP 401.
- [ ] Fetches all active **Feeds** concurrently with bounded concurrency and an 8-second per-**Feed** timeout, skipping disabled **Feeds**.
- [ ] Records a **Fetch Run** with `trigger: 'cron'` for each active **Feed**, isolating individual **Feed** failures so one broken **Feed** does not abort others.
- [ ] `vercel.json` configures the daily `0 0 * * *` UTC cron schedule targeting `/api/cron/fetch`.
- [ ] Automated tests verify `CRON_SECRET` enforcement, concurrent execution, and `trigger: 'cron'` **Fetch Run** recording.
