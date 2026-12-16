# 02: Split Saran into Saran and Generated Saran

**What to build:** Separate the suggestion text from generation metadata. A **Saran** becomes just its text and creation time; **Generated Saran** metadata (Article, problem, supporting quote, persona) moves into a one-to-one child record. Existing rows migrate without data loss and keep their IDs. Deleting a Feed or Article must not leave orphan Saran rows that look manual, so a database trigger deletes the parent Saran whenever its generated metadata row is deleted. Every existing Saran surface - generation, Article detail, the generated list, Dashboard counts, and the notebook data load - must behave as before. Update the glossary and add an ADR for the split and the rejected nullable-column alternative.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] `saran` contains only id, text, and created_at, with a created_at index.
- [ ] `generated_saran` contains saran_id (primary key), article_id, masalah, bukti_kutipan, persona; all NOT NULL; article_id indexed.
- [ ] The migration creates the child table, backfills every existing Saran, and only then drops the moved columns, preserving IDs.
- [ ] An AFTER DELETE trigger on `generated_saran` removes the parent Saran, including when a Feed/Article cascade deletes the metadata.
- [ ] Generation saves Saran + metadata and still marks the Article completed.
- [ ] Regeneration replaces only that Article's Generated Saran; Manual Saran survive.
- [ ] Article detail still lists an Article's Saran with the same response shape.
- [ ] The generated Saran list still supports keyword, Feed, Persona, and date filters.
- [ ] Dashboard Saran count remains correct.
- [ ] The notebook data load no longer selects the unused `article_id` and still runs against the migrated database.
- [ ] GLOSSARY.md defines Saran, Generated Saran, and Manual Saran.
- [ ] ADR 0005 records the split, the nullable-column alternative, the trigger invariant, and the notebook impact.
- [ ] `pnpm test` and `pnpm typecheck` pass; the migration has been applied to the development database.
