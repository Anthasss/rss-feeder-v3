# Spec: Saran Split & Manual Saran API

## Problem Statement

The suggestion-box dataset only holds AI-generated **Saran** tied to an **Article**. There is no way to record a human-written **Saran** from the other web app, the **Saran** text is entangled with generation metadata (`masalah`, `bukti_kutipan`, `persona`, `article_id`), and the CSV/JSONL export endpoint is now dead weight because the topic-modeling notebook reads the database directly.

## Solution

Split **Saran** into a plain text record and a **Generated Saran** metadata record, add an authenticated `POST /api/saran` endpoint (with CORS for the future web app) to record a single **Manual Saran**, add a generated/manual scope toggle and updated Dashboard cards, remove the export feature, and let the notebook choose whether **Manual Saran** join the corpus.

## User Stories

1. As the author of the other web app, I want to POST a single **Saran** text, so that human-written suggestions enter the dataset.
2. As the author of the other web app, I want a `201` response containing `id`, `saran`, `createdAt`, so that I can confirm and store the created record.
3. As the author of the other web app, I want to authenticate with a bearer `SARAN_API_SECRET`, so that only my app can write.
4. As the author of the other web app, I want CORS to allow my origin, so that a browser-based app can call the endpoint.
5. As an operator, I want the allowed origin configured by env var, so that I can set the real origin once the other app exists without redeploying code.
6. As an operator, I want a preflight `OPTIONS` response, so that browser requests with `Authorization` and `Content-Type` succeed.
7. As a dataset owner, I want empty or over-long **Saran** rejected with `400`, so that the dataset stays clean.
8. As a dataset owner, I want duplicate **Saran** accepted, so that repeated suggestions are not silently lost.
9. As a dataset owner, I want a **Manual Saran** to exist without an **Article**, so that suggestions from outside RSS collection are representable.
10. As a dataset owner, I want existing **Saran** and their metadata preserved through the migration, so that no dataset rows are lost.
11. As a dataset owner, I want **Generated Saran** to keep `masalah`, `bukti_kutipan`, `persona` and their **Article**, so that grounding and provenance stay intact.
12. As a workspace user, I want the **Article** detail view to still list its **Saran**, so that auditing generation keeps working.
13. As a workspace user, I want adding a **Manual Saran** to leave every **Article**'s **Saran** status untouched, so that generation state stays truthful.
14. As a workspace user, I want reprocessing an **Article** to replace only its **Generated Saran**, so that **Manual Saran** are never deleted by generation.
15. As a workspace user, I want deleting a **Feed** to delete its **Generated Saran** and their parent rows, so that no orphan looks like a **Manual Saran**.
16. As a workspace user, I want the Dashboard "Generated Saran Collected" card with the processing breakdown, so that generation progress stays visible.
17. As a workspace user, I want a "Manual Saran Collected" card labeled "Added via kotak saran app", so that human input is visible at a glance.
18. As a workspace user, I want the succeeded/failed Fetch Run text moved into Quick-Fetch Feeds, so that the recent-run summary sits next to the fetch controls.
19. As a workspace user, I want the Recent Fetch Runs list and View History link unchanged, so that run history is still one click away.
20. As a workspace user, I want a generated/manual toggle on the **Saran** page, so that I can browse both kinds.
21. As a workspace user, I want the toggle reflected in the URL, so that refresh and back preserve my view.
22. As a workspace user, I want keyword search and date range in manual mode, so that I can find a **Manual Saran** among many.
23. As a workspace user, I want feed and persona filters hidden in manual mode, so that I am not offered filters that cannot apply.
24. As a workspace user, I want manual rows to show text and creation time with the same pagination, so that the page behaves consistently.
25. As a workspace user, I want the dead export button and endpoint removed, so that there is one obvious way to get data (the database).
26. As a researcher, I want the notebook to stop selecting the unused `article_id`, so that the schema split does not break it.
27. As a researcher, I want an `INCLUDE_MANUAL` flag, so that I can choose whether **Manual Saran** enter topic modeling.
28. As a future maintainer, I want a glossary entry for **Saran**, **Generated Saran**, and **Manual Saran**, so that the vocabulary is unambiguous.
29. As a future maintainer, I want an ADR recording the split and the rejected nullable-column alternative, so that the decision is not re-litigated blindly.
30. As a developer, I want the split covered by schema, handler, service and route tests, so that regressions are caught.

## Implementation Decisions

- **Schema**: `saran` keeps `id`, `saran` (text, NOT NULL), `created_at`, plus a `created_at` index. New `generated_saran` holds the generation metadata:

  ```ts
  generatedSaran = pgTable('generated_saran', {
    saranId: integer('saran_id')
      .primaryKey()
      .references(() => saran.id, { onDelete: 'cascade' }),
    articleId: integer('article_id')
      .notNull()
      .references(() => articles.id, { onDelete: 'cascade' }),
    masalah: text('masalah').notNull(),
    buktiKutipan: text('bukti_kutipan').notNull(),
    persona: text('persona').notNull(),
  })
  ```

- **Migration**: create `generated_saran`, backfill from `saran`, then drop the moved columns, so IDs need no sequence work. The migration is hand-ordered; a naive generated migration would drop columns before the backfill.
- **Integrity trigger**: `AFTER DELETE ON generated_saran` deletes the parent `saran` row. The invariant is "a **Saran** without a `generated_saran` row is a **Manual Saran**", and it must hold under Feed/Article cascades.
- **API contract**: `POST /api/saran`, `Authorization: Bearer <SARAN_API_SECRET>`, body `{ "saran": string }`, trimmed, non-empty, max 2000 chars, response `201 { id, saran, createdAt }`; `401` unauthorized, `400` invalid. No idempotency key, duplicates allowed.
- **CORS**: allowed origin from `SARAN_API_ALLOWED_ORIGIN` (placeholder until the other web app exists); echo the origin only on match, `Vary: Origin`, preflight `204` with `POST, OPTIONS` and `Authorization, Content-Type`.
- **Auth reuse**: extract the constant-time bearer check used by the cron route into a shared helper instead of duplicating it.
- **List contract**: `listSaranFn({ scope })` returns a discriminated union; `generated` keeps today's filters, `manual` supports query and date range only. Default scope `generated`.
- **Dashboard metrics**: `saran: { generated, manual }`, computed from `generated_saran` and from `saran` lacking a generated row.
- **Export removal**: delete the export route, core, tests, and both header button sets.
- **Notebook**: `SELECT id, saran`, `INCLUDE_MANUAL` boolean choosing `JOIN` vs `LEFT JOIN` on `generated_saran`.
- **Docs**: glossary entries and ADR 0005.

## Testing Decisions

- Test external behavior through injected dependencies, not internals: request/response contracts, DB state transitions, rendered UI.
- Modules covered: schema config, POST handler (auth, CORS, validation, insert), Saran list normalization and generation save/delete, Article detail Saran query, Dashboard counts, Saran page toggle, Dashboard cards.
- Prior art: the existing Saran export handler tests, cron handler tests, Saran service tests, Saran and Dashboard route tests, and schema config tests.
- The DB trigger is verified by migration review and a manual database check, since tests use mocked repositories.
- The preferred seam is the HTTP handler with an injected repository for the new endpoint; all other work reuses existing seams.

## Out of Scope

- A UI form to create or edit **Manual Saran**, or to delete them.
- Attaching a **Manual Saran** to an **Article** or giving it a persona.
- Batch POSTs, idempotency keys, rate limiting.
- The real CORS origin (placeholder only) and the other web app itself.
- Topic modeling of **Manual Saran** by default.
- Replacing the export feature with another download path.

## Further Notes

- Export existed before the notebook read PostgreSQL directly; removing it is deliberate, not an accident.
- The placeholder origin should be treated as a deployment TODO.
- Work is published as six tracer-bullet tickets under `issues/`.
