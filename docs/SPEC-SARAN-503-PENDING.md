# Spec: Keep Articles Pending on Gemini 503 Overload

## Problem Statement

When generating **Saran** for an **Article**, the Gemini API sometimes returns a transient `503` (`UNAVAILABLE`) error because its servers are heavily loaded. Currently, only `429` (`RESOURCE_EXHAUSTED`) errors leave the **Article** in `pending` state. Any `503` error is treated as a terminal failure: the **Article** is marked with `saranStatus = 'error'`, preventing scheduled cron runs and batch **Saran** generation from automatically retrying it later, and requiring manual intervention for each affected **Article**. Existing **Articles** that already failed with `503` are also stuck in `error`.

## Solution

Treat Gemini `503` (`UNAVAILABLE`) errors as transient rather than terminal failures during **Saran** generation. When a `503` occurs, keep the **Article** in `pending` state (or reset it to `pending` with cleared error metadata if it was being retried from `error`), fail fast without in-request backoff, and allow cron and UI batch fanout to continue processing the remaining **Articles** in the queue without incrementing terminal error counts. Additionally, run a database migration to reset existing **Articles** stuck in `error` due to `503` / `UNAVAILABLE` back to `pending` so they are picked up automatically on subsequent runs.

## User Stories

1. As a workspace user, I want an **Article** that encounters a Gemini `503` error during **Saran** generation to remain `pending`, so that it is automatically retried on a later cron or batch run.
2. As a workspace user, I want an **Article** whose `saranStatus` was `error` and that hits a Gemini `503` when manually retried (`retry = true`) to be reset to `pending` with its previous error cleared, so that it re-enters the automatic queue.
3. As a workspace user, I want scheduled cron **Saran** processing to continue to the next pending **Article** when one **Article** hits a `503`, so that a single transient Gemini blip does not stall the rest of the batch.
4. As a workspace user, I want UI batch fanout **Saran** generation to continue to the next pending **Article** when one **Article** hits a `503`, so that unaffected **Articles** in the queue still get their **Saran** generated.
5. As a workspace user, I want `503` errors not to increment `errorCount` in cron summaries or UI batch progress, so that transient server overload is not misreported as a terminal **Article** failure.
6. As a workspace user, I want **Saran** generation to fail fast on `503` without sleeping inside the request, so that cron and serverless time budgets are not exhausted by backoff waits.
7. As a workspace user, I want non-`503` and non-`429` failures (such as missing extractable text, invalid model JSON, or `400`/`500` errors) to continue marking the **Article** as `error`, so that genuinely broken **Articles** are not retried indefinitely.
8. As a workspace user, I want `429` (`RESOURCE_EXHAUSTED`) rate-limit handling to remain unchanged (stopping/pausing the batch while keeping **Articles** `pending`), so that Free Tier quota protection still works as designed.
9. As a workspace user, I want existing **Articles** in the database that are already marked `error` with a `503` or `UNAVAILABLE` message to be reset to `pending` (with `saranError` and `saranProcessedAt` cleared), so that past `503` failures are automatically reprocessed without manual retries.
10. As a workspace user, I want existing **Articles** in the database that failed for non-`503` reasons to remain in `error` after the migration, so that unrelated failures are not unexpectedly re-queued.

## Implementation Decisions

- **Transient 503 Detection**: Add a dedicated error classifier alongside the existing rate-limit classifier that detects `503` errors when `error.status === 503` or when the error message contains `503` or `UNAVAILABLE`.
- **Service Unavailable Domain Error**: Introduce a dedicated `SaranServiceUnavailableError` (HTTP `503`) mirrored after the existing rate-limit error class (`SaranRateLimitError`, HTTP `429`).
- **Single-Article Saran Generation Contract**:
  - Catch `503` errors from the Gemini generator before the terminal `error` fallback.
  - Do not sleep or retry within the same request (fail fast).
  - If the **Article** is already `pending`, leave its status untouched; if its status is not `pending` (for example, a retried `error` **Article**), explicitly update it to `pending` with `saranError = null` and `saranProcessedAt = null`.
  - Throw `SaranServiceUnavailableError` to the caller.
- **Repository Status Update Interface**: Allow `markArticleSaranStatus` to accept `processedAt: Date | null` so resetting a retried **Article** back to `pending` can clear `saranProcessedAt` to `null`.
- **Cron Batch Handling**: In the cron **Saran** processor, catch `SaranServiceUnavailableError` (or errors matching the `503` classifier) without incrementing `errorCount` and continue iterating over the remaining pending **Articles** (unlike `429`, which sets `stoppedReason = 'rate_limited'` and breaks).
- **UI Batch Fanout Handling**: In the client-side **Saran** batch runner, catch `503` errors without incrementing `errorCount` and continue to the next **Article** in the batch (unlike `429`, which pauses the batch with `paused_rate_limit`). Keep the existing `SaranBatchProgress` and `CronSaranSummary` shapes unchanged without adding new counter fields.
- **Database Backfill Migration**: Add a SQL migration that updates `articles` where `saran_status = 'error'` and (`saran_error ILIKE '%503%'` or `saran_error ILIKE '%UNAVAILABLE%'`) to `saran_status = 'pending'`, `saran_error = NULL`, and `saran_processed_at = NULL`.

## Testing Decisions

- **Behavior-First Testing**: Test only external behavior through existing dependency-injected seams (in-memory repositories, injected `generateSaran` / `generateArticleSaran` stubs, and deterministic clocks), avoiding assertions on internal helper calls.
- **Single-Article Saran Generation Tests**: Verify that a `pending` **Article** hitting a `503` (both via `status: 503` and via `'503 UNAVAILABLE'` message) throws `SaranServiceUnavailableError` and remains `pending` with `saranError = null`; verify that a retried `error` **Article** (`retry: true`) hitting a `503` is reset to `pending` with `saranError = null` and `saranProcessedAt = null`; verify that non-`503`/non-`429` errors still mark the **Article** as `error`.
- **Cron Batch Tests**: Verify that when one **Article** in a cron batch hits `503`, `errorCount` stays `0`, the affected **Article** remains `pending`, and subsequent **Articles** in the batch are still processed to completion.
- **UI Batch Fanout Tests**: Verify that when one **Article** in a fanout batch hits `503`, `errorCount` stays `0`, the batch does not pause, and subsequent **Articles** in the batch continue processing.
- **Migration Verification**: Verify the SQL migration applies cleanly and only resets `error` rows matching `503` or `UNAVAILABLE`.

## Out of Scope

- Adding in-request exponential backoff or multi-attempt retries inside a single **Article** **Saran** generation call.
- Adding new UI badges, progress counters, or `CronSaranSummary` fields specifically for deferred `503` attempts.
- Treating arbitrary `500`/`502`/`504` or network timeout errors as `pending` (only `503` / `UNAVAILABLE` and existing `429` / `RESOURCE_EXHAUSTED` are kept `pending`).

## Further Notes

- This change aligns with the existing 1-**Article**-per-request architecture where **Saran** generation failures are isolated per **Article** and pending queues are drained by cron and UI batch fanout.
- Because `articles.saran_error` persists the upstream error message string, the migration can target past `503` / `UNAVAILABLE` failures selectively without resetting unrelated `error` **Articles**.
