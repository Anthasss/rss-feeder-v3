# 01: Database Schema for SINTA Authors

**What to build:** Create the `sinta_authors` and `sinta_imports` tables with proper indexes, relations, and enums in the Drizzle schema.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Add `sintaAuthors` table: id (serial PK), name (text, not null), department (text, not null), sintaId (integer, unique, not null), createdAt, updatedAt
- [ ] Add `sintaImports` table: id (serial PK), importedAt (timestamp, default now), rowCount (integer), status (enum: 'success' | 'error'), errorMessage (text, nullable)
- [ ] Add unique index on `sinta_authors.sinta_id`
- [ ] Add index on `sinta_authors.department`
- [ ] Add relations for both tables
- [ ] Export types: `SintaAuthor`, `NewSintaAuthor`, `SintaImport`, `NewSintaImport`, `SintaImportStatus`
- [ ] Run `pnpm db:generate` to create migration file