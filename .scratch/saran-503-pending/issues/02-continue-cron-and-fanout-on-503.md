# 02: Continue cron and UI batch Saran processing on Gemini 503

**What to build:** Scheduled cron **Saran** runs and UI batch fanout catch `SaranServiceUnavailableError` / `503` without incrementing `errorCount` or stopping/pausing the batch, continuing to generate **Saran** for the remaining `pending` **Articles** in the queue while leaving `429` pause/stop behavior intact.

**Blocked by:** 01: Keep single-Article Saran generation pending on Gemini 503

**Status:** ready-for-agent

- [ ] Cron **Saran** processing catches `SaranServiceUnavailableError` (or `503`-classified errors), does not increment `errorCount`, leaves the affected **Article** `pending`, and continues processing subsequent **Articles**
- [ ] UI batch fanout catches `503` errors, does not increment `errorCount`, does not pause the batch, and continues processing subsequent **Articles**
- [ ] Existing `CronSaranSummary` and `SaranBatchProgress` shapes remain unchanged
- [ ] Existing `429` (`rate_limited` / `paused_rate_limit`) behavior remains unchanged
- [ ] Covered by unit tests for both cron **Saran** processing and UI batch fanout
