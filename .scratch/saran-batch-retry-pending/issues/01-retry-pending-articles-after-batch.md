# 01: Retry still-pending Articles after the batch drains

**What to build:** After the initial batch queue is exhausted, re-list pending **Articles** and retry only those from this run that still have an attempt left, paced like the first pass. A successful retry fills the completed or no-problem segment normally. The run's total stays fixed at the initial count. Newly pending **Articles** outside the original set are ignored. An empty re-list ends the run normally, and rate-limit pauses or Stop skip re-listing. The provider supplies its existing pending-list call to the fanout.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] A transient 503 on an Article is retried once after re-listing and can complete successfully.
- [ ] The progress total never changes during the run.
- [ ] Re-listed IDs outside the original set are not processed.
- [ ] No re-list happens after a rate-limit pause or an abort.
- [ ] An empty re-list ends with the same completed result as today.
- [ ] Retry requests are paced with the same delay as the first pass.
- [ ] Unit tests cover the retry-success, ignored-new-ID, empty-re-list, rate-limit and abort paths.
- [ ] An app-shell integration test proves the provider wiring end to end.
