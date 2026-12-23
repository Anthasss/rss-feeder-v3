# 02: Dashboard Batch Actions Onto Summary Cards

**What to build:** The Dashboard batch controls live on the summary cards they affect. Fetch All Active Feeds is an icon button at the top-right of the Total Feeds card, disabled when there are no active Feeds or a fetch is running, and spinning while it runs. Generate Saran is an icon button at the top-right of the Generated Saran Collected card, disabled and animated while generating. Both keep their accessible names and hover tooltips. The Dashboard page header and its actions module disappear.

**Blocked by:** 01: Top-Bar Page Title & Feeds Header Removal

**Status:** ready-for-agent

- [ ] Fetch All Active Feeds sits top-right on the Total Feeds card, is disabled with zero active Feeds or while fetching, spins while fetching, and has an accessible name and tooltip.
- [ ] Generate Saran sits top-right on the Generated Saran Collected card, is disabled while generating, shows a busy icon, and has an accessible name and tooltip.
- [ ] The summary cards remain readable at every breakpoint; the controls do not overlap the card labels.
- [ ] The Dashboard header and the header-actions module are deleted.
- [ ] Dashboard page tests still cover the fan-out fetch and the disabled state, queried from within their cards.
