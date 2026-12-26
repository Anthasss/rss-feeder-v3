# Merge Dashboard Fetch Cards into Quick-Fetch Feeds

## Problem Statement

The Dashboard shows two separate fetch-related cards side by side: Quick-Fetch Feeds and Recent Fetch Runs. Both present the latest Fetch Run activity for Feeds, so the Dashboard duplicates information and splits attention across two lists. A user scanning a Feed in Quick-Fetch Feeds cannot see whether its most recent Fetch Run succeeded, failed, or was triggered manually versus by Cron without looking at the other card. The second card also consumes half the bottom row while duplicating Feed names already listed in Quick-Fetch Feeds.

## Solution

Keep a single full-width Quick-Fetch Feeds card as the only fetch-related card on the Dashboard. Next to each Feed's "Last fetched" timestamp, show the Feed's latest Fetch Run as status (`success` or `error`) and trigger (`manual` or `cron`) badges. When the latest Fetch Run failed, show its error message below the Feed's metadata. Remove the Recent Fetch Runs card and its "View Feed History" link entirely.

The Quick-Fetch header keeps its existing recent-runs summary (`N succeeded · M failed`, or the no-runs message) and its Manage Feeds link. The Dashboard keeps the desktop viewport-fill layout with a pinned header and scrollable Feed list.

## User Stories

1. As a Dashboard user, I want only one fetch-related card on the Dashboard, so that I am not reading the same Feed activity twice.
2. As a Dashboard user, I want the Quick-Fetch Feeds card to span the full bottom row, so that the Feed list uses the available space.
3. As a Dashboard user, I want to see the latest Fetch Run status (`success` or `error`) next to a Feed's "Last fetched" timestamp, so that I can immediately tell whether its most recent collection worked.
4. As a Dashboard user, I want to see the latest Fetch Run trigger (`manual` or `cron`) next to that Feed's "Last fetched" timestamp, so that I know whether the latest collection was triggered by me or by the daily Cron.
5. As a Dashboard user, I want a Feed's badge to reflect its own latest Fetch Run even when that run falls outside the workspace's 10 most recent Fetch Runs, so that badges are never silently missing for an older Feed.
6. As a Dashboard user, I want a Feed that has never been fetched to show no status or trigger badge and to keep showing "Never", so that empty history is not misrepresented as a Fetch Run.
7. As a Dashboard user, I want a failed latest Fetch Run to show its error message beneath the Feed metadata, so that I can understand what went wrong without leaving the Dashboard.
8. As a Dashboard user, I want a long error message clipped to a few lines with the full text available on hover, so that one failure does not blow up the Feed row.
9. As a Dashboard user, I want a live failed quick-fetch not to display its error twice, so that the row stays readable.
10. As a Dashboard user, I want a live quick-fetch failure's inline message to remain visible while it is happening, so that immediate feedback is preserved.
11. As a Dashboard user, I want the latest run badges and error message to update after a manual fetch or Fetch All Active Feeds completes, so that the Dashboard reflects the new Fetch Run without a reload.
12. As a Dashboard user, I want the Quick-Fetch header summary of recent succeeded and failed Fetch Runs to remain, so that I keep the at-a-glance recent-runs overview.
13. As a Dashboard user, I want the no-recent-runs message to remain when there are no recent Fetch Runs, so that the summary does not show misleading zeros.
14. As a Dashboard user, I want the Recent Fetch Runs card to be gone, so that no duplicate list remains on the Dashboard.
15. As a Dashboard user, I want the "View Feed History" link removed from the Dashboard along with that card, so that no orphaned action remains.
16. As a Dashboard user, I want the "Manage Feeds" link to remain on the Quick-Fetch card header, so that Feed management is still one click away.
17. As a Dashboard user, I want the Dashboard's Feed rows, active/disabled badges, URLs, and Fetch Now controls to remain unchanged, so that existing quick-fetch behavior is preserved.
18. As a Dashboard user, I want disabled Feeds to keep appearing in the list with their latest Fetch Run badges, so that I can see the last outcome of a paused Feed.
19. As a Dashboard user, I want the empty states for no Feeds and no recent Fetch Runs to remain intact, so that a fresh workspace still explains what to do next.
20. As a Dashboard user on a desktop viewport, I want the single card to fill the remaining height with a pinned header and scrollable Feed list, so that the layout still behaves like before.
21. As a Dashboard user, I want the existing status and trigger badge labels and visual variants preserved, so that the moved badges read the same way they did on the removed card.
22. As a Dashboard user, I want durations, added/skipped counts, and full Fetch Run history to stay off the Dashboard yet remain available on the Feed History page, so that the Dashboard stays concise.

## Implementation Decisions

- **Dashboard data contract**: Each Feed item in Dashboard data gains an optional `latestFetchRun` containing its status, trigger, and error message. `recentFetchRuns` remains in Dashboard data as the globally limited list used for the Quick-Fetch header summary.
- **Latest Fetch Run source**: The latest Fetch Run per Feed is resolved server-side from Fetch Runs — latest by start time, breaking ties by newest id — rather than derived from the globally limited recent list. A Feed with no Fetch Runs has no latest run.
- **Repository seam**: The dashboard repository exposes each Feed's latest Fetch Run alongside the Feed list; the core aggregation passes it through unchanged. No schema change or migration is required.
- **Merged card ownership**: The Quick-Fetch Feeds card becomes the sole owner of per-Feed Fetch Run display. The Recent Fetch Runs card component is removed, and the Dashboard renders the Quick-Fetch card without the two-column grid wrapper.
- **Badge placement and presentation**: Status and trigger badges render inline immediately after the "Last fetched" timestamp. Status uses lowercase `success`/`error` with the existing default/destructive badge variants; trigger uses lowercase `manual`/`cron` with the outline badge variant. No badges render when the Feed has no latest Fetch Run.
- **Error message presentation**: When the latest Fetch Run is an error, its error message appears below the Feed metadata in the destructive, bordered, three-line-clamped block with the full message in the title attribute. If live fetch progress for that same Feed currently exposes an error inline, the persisted error block is suppressed for that Feed to avoid duplication. The existing inline progress messages for succeeded and failed quick fetches remain.
- **Card header**: The existing succeeded/failed recent-runs summary and no-runs message remain unchanged. The Manage Feeds link remains. The View Feed History link is removed entirely.
- **Layout**: The Quick-Fetch card spans the full content width and keeps its pinned header and scrollable list body for desktop viewport-fill behavior.

## Testing Decisions

Good tests assert externally observable behavior: what Dashboard data contains for given repository inputs, and what the user sees on the Dashboard after interactions. They avoid asserting component internals or private helpers.

Existing seams, highest first:

1. **Dashboard core seam** — `getDashboardData` over the in-memory dashboard repository: each Feed returns its latest Fetch Run, a Feed without runs returns none, and the recent Fetch Runs list and custom recent limit behavior remain unchanged. Prior art: existing dashboard core tests using the fake repository.
2. **Dashboard route seam** — the Dashboard page rendered with mocked server data and fan-out progress: asserts badges appear next to the matching Feed's Last fetched text, persisted errors render, live failed progress suppresses the duplicate persisted error, the Recent Fetch Runs card and View Feed History link are absent, header summary and Manage Feeds remain, refreshed data updates badges after fetch, empty states hold, and the single full-width scrollable card layout is used. Prior art: the existing Dashboard route tests covering summary cards, quick-fetch interaction, progress toast, and layout structure.
3. **Quick-Fetch card seam** — isolated card rendering: verifies status/trigger badge labels and variants, no badges without a latest run, error block rendering and suppression rule, header summary, empty states, and Manage Feeds link. Prior art: the existing Quick-Fetch Feeds card tests.

No new seam is introduced. The Drizzle repository implementation remains covered by typecheck and the existing core pattern, consistent with the rest of the dashboard repository.

## Out of Scope

- Moving durations, added/skipped counts, or timestamps other than "Last fetched" onto the Dashboard.
- Keeping or replacing the View Feed History link anywhere on the Dashboard.
- Changes to the Feed History page, its table, or navigation.
- Changes to fetch execution, Cron scheduling, manual collection behavior, or the Fetch Run schema.
- Database migrations or schema changes.
- Changes to the Dashboard summary cards at the top.

## Further Notes

- Glossary: **Fetch Run** already covers this concept; no glossary change or ADR is needed.
- The removed Recent Fetch Runs card has no dedicated component test; its behavior is covered by the Dashboard route tests.
- The removed duration-formatting test belongs to the deleted card and should be dropped rather than relocated.
- If a Feed's latest Fetch Run is outside the workspace's 10 most recent Fetch Runs, it still shows a badge; the header summary continues to describe only those 10 recent runs.

## Status

ready-for-agent
