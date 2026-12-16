# 05: Dashboard Saran cards and Fetch Run text move

**What to build:** Regroup the Dashboard so **Saran** is shown in two places: a "Generated Saran Collected" card that keeps the Article processing breakdown, and a "Manual Saran Collected" card with the sub-line "Added via kotak saran app". The succeeded/failed summary of recent **Fetch Runs** moves from the summary card into the Quick-Fetch Feeds header; the Recent Fetch Runs list and its View History link stay unchanged.

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] The generated card shows the Generated Saran count and the Article status breakdown.
- [ ] The manual card shows the Manual Saran count and "Added via kotak saran app".
- [ ] Quick-Fetch Feeds shows "x succeeded · y failed" computed from the same recent-10 Fetch Runs as before.
- [ ] The Recent Fetch Runs list card and View History link are unchanged.
- [ ] Dashboard metrics expose generated and manual Saran counts.
- [ ] Dashboard route and component tests are updated.
