# 02: SINTA Publications CSV Import Engine & Server API

**What to build:**
Implement a high-performance CSV parser and serverless-optimized import engine for SINTA publications datasets (~50k rows). The parser filters out any publication rows whose `sinta_id` does not match an existing author in the `sinta_authors` table, truncates old publications, and performs bulk inserts in 1,000-row chunks. Expose `importSintaPublicationsFn` and `getLastPublicationImportFn` server functions.

**Blocked by:** 01: SINTA Publications Schema, Relations & Domain Repository

**Status:** ready-for-agent

- [ ] CSV parser handles standard and quoted publication CSV rows correctly.
- [ ] Publications matching an existing author `sinta_id` are mapped to `authorId`.
- [ ] Publications without a corresponding `sinta_authors` record are silently ignored during import.
- [ ] Bulk inserts process in batches of 1,000 rows for serverless execution efficiency.
- [ ] `importSintaPublicationsFn` and `getLastPublicationImportFn` server functions created and tested.
- [ ] Unit and integration tests pass for parsing, matching, and server functions.
