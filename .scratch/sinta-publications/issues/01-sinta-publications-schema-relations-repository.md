# 01: SINTA Publications Schema, Relations & Domain Repository

**What to build:**
Define the database schema for `sinta_publications` with a foreign key referencing `sinta_authors.id` (`onDelete: 'cascade'`), schema relations, and an audit table `sinta_publication_imports`. Generate and apply database migrations, and implement domain repository methods to list publications by author ID with pagination and ordering.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] `sinta_publications` table and `sinta_publication_imports` audit table created in Drizzle schema.
- [ ] Foreign key `author_id` references `sinta_authors.id` with cascade delete.
- [ ] Drizzle migrations generated and executed successfully.
- [ ] Repository methods implemented for querying publications by author ID and creating publication import audit records.
- [ ] Repository unit tests pass for database queries, foreign key behavior, and pagination.
