# 04: Reorder Saran Table Columns & Link Bukti Kutipan

**What to build:** Update the `/saran` table to display 5 columns in the exact order **Saran**, **Masalah**, **Bukti Kutipan**, **Persona**, and **Feed**, removing the **Article** and **Created** columns. Make **Bukti Kutipan** a clickable external link to the **Article** URL when present (opening in a new tab with an external-link icon and underline-on-hover styling), and render plain italic text when no URL exists.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] The `/saran` table renders exactly 5 columns in order: **Saran**, **Masalah**, **Bukti Kutipan**, **Persona**, and **Feed**.
- [ ] The **Article** and **Created** columns are no longer rendered in the `/saran` table header or rows.
- [ ] **Saran**, **Masalah**, and **Bukti Kutipan** continue to wrap naturally across lines without single-line truncation.
- [ ] Clicking **Bukti Kutipan** opens the source **Article** URL in a new tab (`target="_blank"` with `rel="noopener noreferrer"`) and displays an external-link icon when `articleUrl` is present; rows without `articleUrl` render plain italic text.
- [ ] `/saran` UI route tests verify the 5-column order, absence of **Article**/**Created**, and **Bukti Kutipan** link/fallback behavior.
