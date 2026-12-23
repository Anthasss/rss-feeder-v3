# 09: Contract - Delete the Old Header Layer

**What to build:** Once every page has migrated, the shared Page Header module has no callers and is deleted, together with dead props, imports, and header-only tests left behind by the migrations. The repo ends with exactly one owner of page identity (the top bar) and no duplicate headers anywhere.

**Blocked by:** 01 through 08

**Status:** ready-for-agent

- [ ] The shared Page Header module is deleted and nothing imports it.
- [ ] No dead header props, imports, or header-only test files remain.
- [ ] No page renders its title twice; every page shows exactly one level-one heading.
- [ ] `npm run typecheck` and the full `npm run test` suite pass.
