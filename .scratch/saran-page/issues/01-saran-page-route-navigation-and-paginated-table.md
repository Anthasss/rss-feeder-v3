# 01: Saran Page Route, Navigation & Paginated Table

**What to build:** Add the `/saran` route and expose a **Saran** navigation link in the app shell between **Articles** and **History**. When a user opens `/saran`, they see a page header with the title, subtitle, and total **Saran** count, a read-only 7-column table (**Feed**, **Article**, **Persona**, **Masalah**, **Saran**, **Bukti Kutipan**, and **Created** formatted in GMT+8), and server-side pagination at 25 items per page with Previous/Next controls. Long text in **Masalah**, **Saran**, and **Bukti Kutipan** wraps naturally so full entries are readable without a drawer, and **Article** titles link out to their source URL when present.

**Blocked by:** None (can start immediately)

**Status:** done

- [ ] **Saran** appears in the top navigation bar (and mobile navigation) between **Articles** and **History** and routes to `/saran`.
- [ ] The `/saran` page header displays the **Saran** title, subtitle, and total **Saran** count.
- [ ] The table renders read-only rows with columns: **Feed**, **Article**, **Persona**, **Masalah**, **Saran**, **Bukti Kutipan**, and **Created** (GMT+8).
- [ ] **Masalah**, **Saran**, and **Bukti Kutipan** wrap naturally across lines without single-line truncation.
- [ ] Clicking an **Article** title opens its external source URL when `articleUrl` is present; rows without a URL render plain text.
- [ ] Server-side pagination displays up to 25 **Saran** rows per page with `Showing X–Y of Z · Page P of T` and working Previous/Next buttons.
- [ ] Empty state renders a clear message when no **Saran** records exist.
- [ ] Server core tests (injected repository), UI route tests (mocked server functions), and app shell navigation tests pass.
