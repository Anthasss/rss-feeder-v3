# 02: Refactor Feeds route into layout and feature components

**What to build:** Separate the **Feeds** route into a layout and top-level coordination shell while moving **Feed** add/edit/delete dialogs and the **Feed** list/actions into feature components that own their local form state, loading/error handling, and server mutations, adopting the shared `Input` primitive and shared error/URL helpers.

**Blocked by:** 01: Extract shared route utilities and Input UI primitive

**Status:** ready-for-agent

- [ ] **Feeds** route file handles route config, loader wiring, layout, and top-level **Feed** list coordination only
- [ ] **Feed** add, edit, and delete dialogs and **Feed** list/action sections live in feature components owning their local state and server calls, notifying the page via callbacks
- [ ] Duplicated local input styling, error formatting, and URL validation helpers are removed in favor of the shared utilities from ticket 01
- [ ] Existing **Feeds** route tests, typecheck, and repo health check pass with identical UI behavior and accessibility
