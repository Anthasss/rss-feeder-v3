# 03: Feed History Count Badge & Spinner Table

**What to build:** Feed History adopts the compact header pattern and introduces the shared pieces. A primary count badge showing only the number sits immediately left of the search field, with a hover tooltip reading "N Fetch Runs recorded". While the page loads, the Fetch Run table is replaced by an announced spinner and pagination is hidden; empty states stay distinct when not loading. The page header block is removed.

**Blocked by:** 01: Top-Bar Page Title & Feeds Header Removal

**Status:** ready-for-agent

- [ ] A shared count badge renders a primary Badge with only the number and a hover tooltip explaining the count.
- [ ] A shared loading spinner renders centered with a status role and screen-reader-only loading text.
- [ ] The Feed History badge reflects the server-reported total, not the rows on the current page.
- [ ] While loading, the table is replaced by the spinner and pagination is hidden; when not loading, empty and populated states render as before.
- [ ] The Feed History header block and its count/loading text are gone.
- [ ] Filter bar and table tests cover the badge number plus tooltip and the spinner state.
