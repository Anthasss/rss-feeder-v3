# 05: Refactor Saran route into layout and feature components

**What to build:** Separate the **Saran** route into a layout and top-level coordination shell while extracting the **Saran** filter/export bar and **Saran** table/pagination into feature components, adopting the shared `Input` primitive and shared error helpers.

**Blocked by:** 01: Extract shared route utilities and Input UI primitive

**Status:** ready-for-agent

- [ ] **Saran** route file handles route config, loader wiring, layout, and top-level filter/pagination coordination only
- [ ] **Saran** filter/export bar and table/pagination live in feature components
- [ ] Duplicated local input styling and error formatting helpers are removed in favor of the shared utilities from ticket 01
- [ ] Existing **Saran** route tests, typecheck, and repo health check pass with identical UI behavior and accessibility
