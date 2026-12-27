# 05: Generate Saran from the database Persona catalog

**What to build:** Saran generation for single-article, batch, and cron paths loads the current Persona catalog from the database before constructing the Gemini prompt, instead of using a hardcoded runtime list. URL-seeded deterministic selection of 1–10 distinct Personas stays intact for a fixed catalog state, `n` is capped to the catalog size, and an empty catalog fails fast with an actionable error without marking the Article as errored so it stays retryable. Historical Generated Saran and the `/saran` Persona filter continue to use their recorded persona text snapshots.

**Blocked by:** 01: View the seeded Persona catalog on /personas

**Status:** ready-for-agent

- [ ] The hardcoded runtime persona list is retired; generation reads Persona descriptions from the database in stable ascending-id order.
- [ ] The URL-seeded PRNG still selects 1–10 distinct Personas deterministically for a fixed catalog state; `n` is capped to `min(plannedN, catalog size)`.
- [ ] Exact selected Persona descriptions are passed into the Gemini generator input; prompt builder, quote verification, deduplication, and Generated Saran persistence are unchanged.
- [ ] An empty Persona catalog fails fast with a clear validation error and leaves the Article's `saran_status` untouched (pending/retryable).
- [ ] Single-article, batch, and cron generation paths all receive the DB-backed repository method without behavior regressions.
- [ ] Existing Generated Saran persona text and the `/saran` Persona filter remain snapshot-based.
- [ ] Gemini Saran spec documentation reflects DB-backed personas, catalog-dependent determinism, `n` capping, and empty-catalog behavior.
- [ ] Saran core and cron test repositories are updated; core tests cover DB loading, capping, empty-catalog failure, and exact generator payload.
- [ ] `pnpm test` and `pnpm typecheck` pass.
