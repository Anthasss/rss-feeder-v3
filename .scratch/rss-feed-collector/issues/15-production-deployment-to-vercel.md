# 15: Production deployment to Vercel

**What to build:** Run full test/typecheck/build verification, configure production environment variables in Vercel, deploy via the `vercel` CLI, and smoke-test the live application.

**Blocked by:** 03: Password gate & session auth functions + /login UI, 06: Feeds management UI (/feeds), 08: Manual fetch actions & fan-out progress UI, 09: Dashboard metrics server function & / UI, 11: Articles browser & detail drawer UI (/articles), 13: Fetch Run history UI (/history), 14: Daily Vercel Cron endpoint (/api/cron/fetch)

**Status:** ready-for-agent

- [ ] All unit/integration tests, TypeScript checks, and production build pass locally.
- [ ] Vercel project is linked and configured with `DATABASE_URL` (Neon), `APP_PASSWORD` (`sretomorozsk`), `SESSION_SECRET`, and `CRON_SECRET`.
- [ ] Production deployment via `vercel` CLI succeeds and serves `/login` with the straight-edged `stone` + `yellow` theme.
- [ ] Live smoke test verifies password login, `/`, `/feeds`, `/articles`, `/history`, and authenticated `/api/cron/fetch` against Neon Postgres.
