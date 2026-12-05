# 04: Refactor History route into layout and feature components

**What to build:** Separate the **Fetch Run** history route into a layout and top-level coordination shell while extracting the **Fetch Run** filter bar and **Fetch Run** table/pagination into feature components, adopting the shared `Input` primitive and shared duration/error helpers.

**Blocked by:** 01: Extract shared route utilities and Input UI primitive

**Status:** ready-for-agent

- [ ] **History** route file handles route config, loader wiring, layout, and top-level filter/pagination coordination only
- [ ] **Fetch Run** filter bar and table/pagination live in feature components
- [ ] Duplicated local input styling, duration formatting, and error formatting helpers are removed in favor of the shared utilities from ticket 01
- [ ] Existing **History** route tests, typecheck, and repo health check pass with identical UI behavior and accessibility
