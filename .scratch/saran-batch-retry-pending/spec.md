# Saran Batch Retry of Still-Pending Articles

## Problem Statement

When batch **Saran** generation runs, the progress bar sometimes stops short of the total and stays there with no error and no explanation. This happens when Gemini returns a 503 UNAVAILABLE: the system resets the **Article** to `pending`, but the progress view has no pending segment and does not count it. Because the batch took the pending ID list once at the start, that **Article** is never retried in the same run, even though it is still pending. The run ends looking "completed" at, say, 7/10.

## Solution

When the batch drains its initial queue, re-list pending **Articles** and retry the ones from this run that still have attempts left. The bar's total stays fixed at the initial count. An **Article** that succeeds on retry fills its completed or no-problem segment normally. An **Article** that is still pending after its final attempt is counted in the error segment for this run only, so the bar can finish, while its database status stays `pending` for the next manual or cron run. Newly pending **Articles** outside the original set are ignored this run. Rate-limit pauses and user stops skip re-listing entirely.

## User Stories

1. As someone running batch **Saran** generation, I want the progress bar to reach its final counts even when Gemini returns 503, so that I know the run ended instead of wondering whether it hung.
2. As an operator, I want a transiently failing **Article** retried once at the end of the run, so that a brief Gemini outage does not silently leave work behind.
3. As an operator, I want the bar's total to stay fixed at the initial **Article** count, so that it never jumps backwards or grows mid-run.
4. As an operator, I want an **Article** that exhausts its attempts to appear in the error segment, so that the run can visibly finish.
5. As an operator, I want that capped **Article** to remain `pending` in the database, so that the next batch or cron run retries it automatically.
6. As an operator, I want newly pending **Articles** that appeared during the run to be ignored, so that counts never exceed the displayed total.
7. As an operator, I want a rate-limit pause to stop the run without re-listing, so that we do not keep hammering Gemini.
8. As an operator, I want pressing Stop during the retry pass to stop cleanly, so that no further requests are sent.
9. As an operator, I want retries paced with the same delay as the first pass, so that the free-tier rate limit is respected.
10. As a user, I want a successful retry to count as completed or no-problem like any other success, so that outcome counts stay accurate.
11. As a user, I want no database status to change just because the bar shows an error, so that the stored data stays truthful.
12. As a user, I want the same definition of pending used at start and at re-list, so that "pending" means one thing everywhere.
13. As a user, I want an empty re-list to end the run normally, so that a fully successful batch behaves exactly as before.
14. As a developer, I want the re-list source injected into the fanout function, so that retry behavior can be tested without a server.
15. As a developer, I want coverage through the existing app-shell injection points, so that the provider wiring is proven end to end.
16. As a developer, I want no schema change, so that this ships as a pure application change.
17. As a developer, I want the progress banner untouched, so that the fix stays contained to fanout and provider wiring.
18. As an operator, I want the cron generation path to keep its current bounded behavior, so that scheduled runs are unaffected.

## Implementation Decisions

- No database schema change and no migration. `saran_status` values stay as they are.
- The batch fanout function gains an optional dependency for fetching the current pending IDs again. The provider supplies its existing pending-list call.
- A per-**Article** attempt count is tracked for the run, with a maximum of 2 attempts per **Article**: the initial attempt plus one retry. This is a constant in the fanout module.
- The run's total is the length of the initial ID list and never changes. Re-listed IDs are only eligible if they belong to that initial set and have attempts left.
- When an **Article** exhausts its attempts while still pending, it is counted once in the error segment, and the internal processed/remaining counters are updated consistently, so the segment counts sum to the fixed total. It is never counted twice.
- The cap outcome is display-only: no status update is written, so the **Article** stays `pending` and remains eligible for the next run.
- A rate-limit error during the retry pass sets the paused state and returns immediately without another re-list. An abort sets the stopped state and returns immediately.
- The retry pass uses the same pacing and sleep dependency as the first pass.
- The progress banner needs no changes: its processed count is derived from completed, no-problem, and error segments.
- The cron batch does not use this fanout path and is intentionally unchanged.

## Testing Decisions

- Good tests assert observable behavior: final progress counts, the order of generated IDs, retry and re-list call counts, and pacing calls. They do not assert internal attempt maps.
- Seams: the existing fanout unit seam (injected generator, sleep, and re-list callback) and the existing app-shell integration seam (provider injection points for pending IDs and generation). No new seams.
- Unit coverage in the fanout test file:
  - A 503'd **Article** is retried after re-listing and succeeds.
  - An **Article** that returns 503 twice is counted in error exactly once and the total stays fixed.
  - Re-listed IDs outside the original set are ignored.
  - A rate-limit error during the retry pass returns paused and does not re-list again.
  - Abort during the retry pass returns stopped.
  - An empty re-list ends with status completed.
- Integration coverage in the app-shell test file through the provider's injection points: first pass leaves one 503'd **Article** pending, re-list returns it, retry succeeds, and the banner shows the full counts. A second case covers the retry cap landing in the error segment while the pending list is unchanged.
- Prior art: the existing fanout Saran tests, the existing app-shell batch tests, and the existing Saran batch progress banner tests (no new banner tests expected).

## Out of Scope

- Changing the global policy that a 503 resets an **Article** to pending.
- Adding a dedicated pending segment or pending count to the progress banner.
- Cron retry behavior, cron batch limits, or cron summaries.
- Backoff strategy for repeated 503s beyond the single retry.
- Retry UI for individual **Articles** or bulk retry of error-status **Articles**.
- Rate-limit resume or automatic continuation after a pause.

## Further Notes

- The error segment at the retry cap is a run-level display outcome, not a persisted status. Someone reading the database afterwards will still see those **Articles** as pending. This is intentional but worth stating in the PR description so it is not mistaken for a bug.
- If we later want the bar to distinguish "gave up this run" from "actually errored", a separate pending-after-retry segment would be the natural extension. It is deliberately not part of this change.
