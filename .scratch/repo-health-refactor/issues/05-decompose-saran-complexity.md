# 05: Decompose Saran export parsing and Saran core complexity

**What to build:** Decompose **Saran** export parameter parsing into scope-specific builders (`articles` vs `saran`), break per-**Article** **Saran** generation into focused phase helpers (eligibility validation, text extraction, LLM invocation with rate-limit/503/error status mapping, and quote filtering/persistence), and simplify **Saran** list query normalization.

**Blocked by:** 02: Remove dead hook, unused exports, and unused error status fields, 03: Deduplicate server core queries and parameter validation

**Status:** ready-for-agent

- [ ] **Saran** export parameter parsing delegates `articles` and `saran` scopes to focused helpers with shallow nesting and identical validation/error behavior.
- [ ] Per-**Article** **Saran** generation is decomposed into single-purpose internal helpers while preserving all status transitions (`pending`, `completed`, `no_problem`, `error`), rate-limit, and 503 handling.
- [ ] **Saran** list query normalization has reduced cyclomatic/cognitive complexity with identical normalized outputs.
- [ ] All **Saran** and **Saran** export unit tests pass.
