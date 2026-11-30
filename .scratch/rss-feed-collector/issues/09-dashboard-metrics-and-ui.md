# 09: Dashboard metrics server function & / UI

**What to build:** Build the Dashboard (`/`) overview displaying **Feed** and **Article** counts, recent **Fetch Runs**, and quick actions to fetch all active **Feeds** or individual **Feeds**.

**Blocked by:** 02: TanStack Start shell, shadcn stone+yellow straight-edge theme, & navigation, 03: Password gate & session auth functions + /login UI, 07: Feed collection, deduplication, & Fetch Run server functions, 08: Manual fetch actions & fan-out progress UI

**Status:** ready-for-agent

- [ ] Authenticated server function returns total **Feed** count (broken down by active vs disabled), total **Article** count, and recent **Fetch Runs**.
- [ ] `/` renders straight-edged metric cards for **Feeds**, **Articles**, and recent **Fetch Run** activity.
- [ ] `/` includes a prominent "Fetch All Active Feeds" quick action with live fan-out progress and individual **Feed** quick-fetch controls.
- [ ] Counts and recent **Fetch Runs** refresh automatically when a manual fetch completes.
