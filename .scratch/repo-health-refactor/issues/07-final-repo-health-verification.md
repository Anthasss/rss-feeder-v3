# 07: Final repo health verification

**What to build:** Run the full static and behavioral verification suite (`typecheck`, `test`, and `health`) on the `refactor/repo-health` branch after all refactoring tickets are complete to confirm zero dead-code or duplication findings in scope and all complexity targets resolved.

**Blocked by:** 01: Add Fallow configuration and health script, 02: Remove dead hook, unused exports, and unused error status fields, 03: Deduplicate server core queries and parameter validation, 04: Deduplicate shared UI components and bulk-progress helper, 05: Decompose Saran export parsing and Saran core complexity, 06: Decompose Cron Saran batching and client fan-out Saran generation

**Status:** ready-for-agent

- [ ] `pnpm typecheck` exits with code 0.
- [ ] `pnpm test` passes all 28 test files and 222 tests.
- [ ] `pnpm health` (`npx fallow`) reports 0 dead-code issues, 0 duplication clone groups in `src/`, and all 4 targeted complexity functions below thresholds.
