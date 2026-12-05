# 02: Remove dead hook, unused exports, and unused error status fields

**What to build:** Remove the superseded fan-out **Saran** hook, unexport internal constants, helpers, and type definitions that have no external consumers, and remove unused `.status` properties from the seven domain error classes whose HTTP status codes are already mapped explicitly by handlers.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] The superseded fan-out **Saran** hook is deleted and has zero remaining references.
- [ ] All unused internal value exports and type exports flagged by Fallow are unexported (while keeping exports used by routes, server wrappers, and unit tests intact).
- [ ] Unused `.status` fields are removed from the seven domain error classes while keeping `SaranServiceUnavailableError.status` intact.
- [ ] Typechecking and the full test suite pass with no regressions.
