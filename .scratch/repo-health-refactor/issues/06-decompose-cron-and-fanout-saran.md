# 06: Decompose Cron Saran batching and client fan-out Saran generation

**What to build:** Decompose Cron **Saran** batch execution and client-side fan-out **Saran** generation into smaller, single-purpose helpers for per-**Article** execution, time-budget/pacing checks, and stop-reason/error handling.

**Blocked by:** 02: Remove dead hook, unused exports, and unused error status fields

**Status:** ready-for-agent

- [ ] Cron **Saran** batch execution is decomposed into smaller helpers while preserving concurrency, time-budget stop reasons, and error isolation.
- [ ] Client-side fan-out **Saran** generation is decomposed into smaller helpers while preserving pacing, abort/stop handling, and rate-limit behavior.
- [ ] All Cron and fan-out **Saran** unit tests pass.
