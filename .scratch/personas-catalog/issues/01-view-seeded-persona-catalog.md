# 01: View the seeded Persona catalog on /personas

**What to build:** A new authenticated "Personas" page in the primary navigation between "Feed History" and "Saran" that displays the database-backed Persona catalog — including each Persona's Indonesian style description and its creation/last-updated timestamps — with an empty state when no Personas exist. A migration creates the catalog and seeds it with the 14 existing style descriptions on both fresh and existing databases, leaving historical Generated Saran persona text untouched. The glossary defines **Persona** and clarifies that a **Generated Saran** records a persona snapshot.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Drizzle migration creates the `personas` table (serial id, non-null description, created/updated timestamps, case-insensitive unique description index) and seeds the 14 existing style descriptions; `generated_saran.persona` remains a plain text column.
- [ ] `GLOSSARY.md` adds **Persona** and clarifies the persona snapshot on **Generated Saran**.
- [ ] Authenticated read path returns Personas in stable ascending-id order; unauthenticated access is rejected.
- [ ] "Personas" nav link appears between "Feed History" and "Saran", with the top bar showing "Personas" on that route.
- [ ] `/personas` renders each description with created/updated timestamps, plus an empty state when the catalog is empty.
- [ ] Core tests (in-memory repository), route tests (mocked server functions), and the ordered-navigation test cover the above.
- [ ] `pnpm test`, `pnpm typecheck`, and `pnpm generate-routes` pass.
