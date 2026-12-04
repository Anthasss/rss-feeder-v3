# 02: Saran Searchbar & Filters

**What to build:** Add a searchbar and filter bar to the `/saran` page matching the **Articles** and **History** card header layout, wired end-to-end to the **Saran** listing query. Users can search case-insensitively across `masalah`, `saran`, and `buktiKutipan`, filter by **Feed** (`All Feeds`), filter by **Persona** (`All Personas`, populated from distinct personas in the database), filter by **From** / **To** GMT+8 dates on `saran.createdAt`, change **Sort Order** (`Newest first` / `Oldest first`), and reset all active filters with **Clear filters**.

**Blocked by:** 01: Saran Page Route, Navigation & Paginated Table

**Status:** done

- [ ] Searchbar performs case-insensitive matching across `masalah`, `saran`, and `buktiKutipan` only (does not match `persona` or **Article** title).
- [ ] **Feed** dropdown lists `All Feeds` plus all **Feeds** and filters **Saran** rows by the selected **Feed**.
- [ ] **Persona** dropdown lists `All Personas` plus distinct `persona` values present in the database and filters **Saran** rows accordingly.
- [ ] **From** and **To** date inputs filter `saran.createdAt` using inclusive GMT+8 day boundaries, and invalid ranges (e.g., `From` after `To`) are rejected cleanly.
- [ ] **Sort Order** toggles between `Newest first` (default) and `Oldest first` by `saran.createdAt`.
- [ ] Applying or changing any search/filter resets pagination to page 1, and **Clear filters** appears only when filters differ from defaults and resets them.
- [ ] Server core tests and `/saran` UI tests verify all search, filter, sort, and reset behaviors.
