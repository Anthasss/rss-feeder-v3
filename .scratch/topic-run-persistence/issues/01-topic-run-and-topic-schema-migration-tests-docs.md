# 01: Topic Run & Topic schema, migration, tests, and documentation

**What to build:** Postgres gains the `topic_runs` and `topics` tables plus the `topic_method` enum, wired into the Drizzle schema with relations and exported TypeScript types. A generated and applied migration creates them without touching any existing table. The schema test suite locks the structure, the domain glossary defines **Topic Run** (one notebook execution) and **Topic**, and an ADR records why runs are per-execution rather than per-method. The result is verifiable by the test suite, the migration command, and the docs alone.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] A `topic_method` enum with values `lda`, `lda_ga`, and `full_llm` exists in the Drizzle schema.
- [ ] `topic_runs` stores `created_at` (not null, default now), `saran_count`, `num_topics`, `n_top_words`, `llm_model`, and `hyperparameters` (JSONB), with an index on `created_at`.
- [ ] `topics` stores `run_id` (cascade-delete FK to `topic_runs`), `method`, `topic_index`, `label`, `interpretation`, `keywords` (`text[]`), nullable `coherence_score`, and nullable `doc_count`.
- [ ] `topics` enforces a unique constraint on `(run_id, method, topic_index)` and has indexes on `run_id` and `method`.
- [ ] Drizzle relations and inferred TypeScript types are exported for both tables.
- [ ] A migration is generated with `drizzle-kit` and applied to the database; no existing table is altered.
- [ ] The schema test suite covers both tables' column lists, nullability, enum values, foreign-key delete behavior, unique constraint, and indexes, and the full Vitest suite passes.
- [ ] `GLOSSARY.md` defines **Topic Run** as one execution of the topic-modeling notebook and **Topic** as a method-tagged cluster within it.
- [ ] An ADR records the per-execution run decision and the alternatives considered (per-method runs vs per-execution runs).
