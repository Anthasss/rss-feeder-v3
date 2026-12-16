# 04: Saran page generated/manual toggle

**What to build:** A two-state control on the **Saran** page that switches the table between **Generated Saran** and **Manual Saran**. The scope is stored in the URL so refresh and back preserve it. Generated mode keeps every existing filter and column. Manual mode shows only Saran without generated metadata, with keyword search over the text, a date range over creation time, the same pagination and newest-first order, and columns for the text and creation time; Feed and Persona filters are hidden because they cannot apply.

**Blocked by:** 02, 03

**Status:** ready-for-agent

- [ ] The scope toggle defaults to generated and is reflected in the URL.
- [ ] Generated mode behavior, filters, and columns are unchanged.
- [ ] Manual mode lists only Saran without generated metadata.
- [ ] Manual mode supports keyword search and date range and hides Feed/Persona filters.
- [ ] Manual rows show text and created-at, newest-first, with the same page size and pagination.
- [ ] Manual mode has an empty state when no rows match.
- [ ] A Saran created through the POST API appears in manual mode after refresh.
- [ ] Route tests cover the toggle, URL state, filters, and pagination.
