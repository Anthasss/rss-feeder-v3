# 03: Refactor Articles route into layout and feature components

**What to build:** Separate the **Articles** route into a layout and top-level coordination shell while moving the **Article** filter/export bar, **Article** list/pagination, and **Article** detail/**Saran** generation modal into feature components that own their local UI state, loading/error handling, and server calls, adopting the shared `Input` primitive and shared error/URL helpers.

**Blocked by:** 01: Extract shared route utilities and Input UI primitive

**Status:** ready-for-agent

- [ ] **Articles** route file handles route config, loader wiring, layout, and top-level filter/pagination/selection coordination only
- [ ] **Article** filter/export bar, **Article** list/pagination, and **Article** detail/**Saran** modal live in feature components owning their local state and server calls, notifying the page via callbacks
- [ ] Duplicated local input styling, error formatting, and safe HTTP URL helpers are removed in favor of the shared utilities from ticket 01
- [ ] Existing **Articles** route tests, typecheck, and repo health check pass with identical UI behavior and accessibility
