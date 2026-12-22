# 02: Publications page with paginated table

**What to build:** A new Publications page reachable from a "Publications" sidebar entry after SINTA Authors. It lists every SINTA Publication in a paginated table (25 per page) with Title (linked to the publication URL in a new tab when present), Author, Department, Year, Venue, Quartile, and Citation count. The page number lives in the URL, the header shows the matching count, and loading/empty states follow the SINTA Authors page conventions. An authenticated server function serves the listing through the publications repository seam, ordered by author name with a stable tiebreaker.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Sidebar shows a "Publications" entry after SINTA Authors and the route renders at `/publications`
- [ ] An authenticated server function returns all SINTA Publications paginated, with total count and total pages
- [ ] The table renders the agreed columns; a title with a URL opens it in a new tab, a title without one is plain text
- [ ] Page number is kept in URL search params and the pagination footer appears only when there is more than one page
- [ ] Loading and empty states render inline, matching the SINTA Authors table
- [ ] Core tests cover pagination boundaries and total count over the in-memory repository; the route test covers rendering and requesting the next page; the app shell test covers the new nav entry
