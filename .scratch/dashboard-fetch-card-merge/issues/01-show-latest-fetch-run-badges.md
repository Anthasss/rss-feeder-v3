# 01: Show each Feed's latest Fetch Run badges in Quick-Fetch

**What to build:** Dashboard data now carries each Feed's own latest Fetch Run (status, trigger, error message) resolved server-side from Fetch Runs — latest by start time, breaking ties by newest id — independent of the 10-run recent summary list. The Quick-Fetch card renders lowercase `success`/`error` (default/destructive) and `manual`/`cron` (outline) badges inline immediately after "Last fetched", and renders no badges for a Feed that has never been fetched. The existing Recent Fetch Runs card stays in place, so the Dashboard remains demoable while the data path and badge presentation land.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Dashboard data includes a nullable latest Fetch Run (status, trigger, error message) on each Feed, resolved per Feed rather than derived from the globally limited recent Fetch Runs list
- [ ] Quick-Fetch renders status and trigger badges inline next to the Feed's Last fetched timestamp with the preserved labels and variants; no badges appear for a Feed with no Fetch Runs
- [ ] Quick-Fetch keeps its existing header summary, Manage Feeds link, row controls, and the Recent Fetch Runs card still renders alongside it
- [ ] Dashboard core tests cover latest Fetch Run per Feed (including none) and unchanged recent Fetch Runs behavior; Quick-Fetch and Dashboard route tests cover badge rendering and update in-memory repository fixtures for the new Feed field
- [ ] Typecheck and existing test suite pass
