# 13: Fetch Run history UI (/history)

**What to build:** Build the `/history` page to inspect past **Fetch Runs**, filter by **Feed**, status, or date range, paginate at 25 per page, and view error details.

**Blocked by:** 02: TanStack Start shell, shadcn stone+yellow straight-edge theme, & navigation, 12: Fetch Run history query server function

**Status:** ready-for-agent

- [ ] Displays **Fetch Runs** in a straight-edged table showing **Feed**, status badge, trigger badge (`manual` | `cron`), timestamp, duration, and added/skipped counts.
- [ ] Filter controls for **Feed**, status (`all` | `success` | `error`), and date range update the **Fetch Runs** table.
- [ ] Failed **Fetch Runs** allow expanding or opening the full `errorMessage` details.
- [ ] Pagination controls navigate 25-item pages while preserving active filters.
