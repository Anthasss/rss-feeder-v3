# 04: Inline list-header filters on Articles and History

**What to build:** Remove the standalone filter cards on the Articles and History pages and place compact, wrapping inline filter controls (including conditional `Clear filters`) inside each list card's header alongside the title.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] The separate top filter card is removed on both `/articles` and `/history`.
- [ ] On `/articles`, the `Articles` list card header contains the title/count on the left and compact, wrapping inline controls (keyword search input + Search button, **Feed** select, `From`, `To`, `Sort By`, `Sort Order`, and `Clear filters` when active) with accessible labels.
- [ ] On `/history`, the `Fetch Runs` list card header contains the title/count on the left and compact, wrapping inline controls (**Feed** select, `Status` select, `From`, `To`, and `Clear filters` when active) with accessible labels.
- [ ] `ArticlesPage` and `HistoryPage` tests verify all filter, sort, search, and clear-filter behaviors with the new inline header layout.
