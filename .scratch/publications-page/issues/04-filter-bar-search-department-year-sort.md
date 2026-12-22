# 04: Filter bar: search, department, year, sort

**What to build:** A full filter bar on the Publications page. Search is case-insensitive and matches the original, Indonesian, and English title as well as the author name. Department and year are selects populated from the distinct values actually present in the SINTA Publication data, served by a small authenticated server function. Sorting supports author, year, and department in ascending or descending order. Every control is encoded in URL search params, invalid values degrade to defaults, and a clear-filters action resets the view.

**Blocked by:** 02 (the page), 03 (avoids two tickets editing the same filter bar at once)

**Status:** ready-for-agent

- [ ] Search matches any of the three title variants and the author name, case-insensitively
- [ ] Department and year selects list every distinct value in the publication data, not just values on the current page
- [ ] Sort supports author, year, and department in both directions; citations and quartile are not sortable
- [ ] All filter, sort, and page state is in the URL and restored on reload; invalid or stale values fall back to defaults instead of erroring
- [ ] A clear-filters action returns to the default view
- [ ] Changing any filter resets to page 1
- [ ] Core tests cover each filter, sort column and direction, and pagination reset; the route test covers search submission and filter changes
