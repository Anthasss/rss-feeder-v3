# 07: Articles Count Badge, Spinner List & Batch Button Removal

**What to build:** The Articles page adopts the count badge and loading spinner, and drops the batch Generate Saran entry point now that the Dashboard owns it. The badge sits immediately left of the search field with a hover tooltip reading "N Articles matched", the article list is replaced by the announced spinner (pagination hidden) while loading, and the Articles header wrapper is deleted. The per-Article Generate Saran action in the detail drawer stays.

**Blocked by:** 02: Dashboard Batch Actions Onto Summary Cards; 03: Feed History Count Badge & Spinner Table

**Status:** ready-for-agent

- [ ] The Articles filter bar shows the numeric badge left of search, using the server-reported total.
- [ ] Hovering the badge explains "N Articles matched".
- [ ] While loading, the article list is replaced by the spinner and pagination is hidden; empty states stay distinct.
- [ ] The Articles header wrapper is deleted and the batch Generate Saran button no longer renders on the page.
- [ ] The detail drawer's Generate Saran action is unchanged.
- [ ] The three batch tests that clicked the removed header button are retargeted to the Dashboard or deleted; the suite passes without them.
