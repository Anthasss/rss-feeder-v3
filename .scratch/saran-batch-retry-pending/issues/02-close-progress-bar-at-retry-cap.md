# 02: Close the progress bar when an Article exhausts its retry

**What to build:** An **Article** still pending after its second attempt is counted once in the error segment and in the internal processed/remaining counters, so the progress bar can reach its fixed total. Its database status is untouched: it stays `pending` for the next manual or cron run.

**Blocked by:** 01: Retry still-pending Articles after the batch drains

**Status:** ready-for-agent

- [ ] Two consecutive 503s on the same Article produce exactly one error segment entry, never a duplicate.
- [ ] The segment counts sum to the fixed total at the end of the run.
- [ ] The Article remains `pending` in the database afterwards.
- [ ] The next run's pending list still includes the Article.
- [ ] A unit test covers the cap accounting and the absence of a status write.
