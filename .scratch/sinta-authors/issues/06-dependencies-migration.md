# 06: Dependencies and Database Migration

**What to build:** Install `papaparse` and run database migrations to create the new tables.

**Blocked by:** 01-db-schema

**Status:** ready-for-agent

- [ ] Add `papaparse` and `@types/papaparse` to `package.json` dependencies
- [ ] Run `pnpm install`
- [ ] Run `pnpm db:migrate` to apply the migration from ticket 01
- [ ] Verify tables exist in database with correct schema
- [ ] Verify import works with the existing CSV at `public/sinta_authors_487.csv`