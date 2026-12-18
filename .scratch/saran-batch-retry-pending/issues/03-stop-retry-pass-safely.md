# 03: Stop the retry pass safely mid-flight

**What to build:** A rate-limit error or a user Stop during the retry pass ends the run immediately with the paused or stopped state, preserving the counts already earned and sending no further generation requests.

**Blocked by:** 01: Retry still-pending Articles after the batch drains

**Status:** ready-for-agent

- [ ] Rate limit during retry sets the paused state and shows the existing rate-limit message.
- [ ] Abort during retry sets the stopped state and sends no further generation calls.
- [ ] Earlier completed and no-problem counts are preserved in both cases.
- [ ] Unit tests cover both stop paths during the retry pass.
