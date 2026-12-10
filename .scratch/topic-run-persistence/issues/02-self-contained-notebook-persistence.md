# 02: Self-contained notebook persistence for lda, lda_ga, and full_llm

**What to build:** A new notebook in the notebook directory - a copy of the existing pipeline with the original left untouched - that runs the whole topic-modeling pipeline and, at the end, writes one **Topic Run** and its 30 interpreted **Topics** (10 each for LDA, LDA+GA, and Full LLM) to Postgres in a single transaction. All helper code (interpretation parser and persistence) lives inline in notebook cells; nothing imports a local Python module. The notebook uses the existing `DATABASE_URL` secret through `psycopg2`, so it behaves exactly like the notebook's current data-loading cell.

**Blocked by:** 01: Topic Run & Topic schema, migration, tests, and documentation

**Status:** ready-for-agent

- [ ] A new notebook file exists alongside the original pipeline notebook, and the original notebook is unchanged.
- [ ] The notebook is self-contained: no imports from a local persistence module; the parser and insert helpers are defined in cells.
- [ ] The parser handles both LLM output formats: the batch format (`=== TOPIK N ===` followed by `Label:` and `Interpretasi:`) and the per-topic format (`Interpretasi topik ke-N` followed by `Label:` and `Interpretasi:`).
- [ ] A missing or blank label/interpretation raises a clear `ValueError` naming the topic.
- [ ] The persistence cell refuses to run with a clear error when any of the LDA, LDA+GA, or Full LLM interpretation variables is missing.
- [ ] One `topic_runs` row is inserted with the Saran count, topic count, top-word count, LLM model name, and the LDA/GA hyperparameters as JSONB.
- [ ] Thirty `topics` rows are inserted: LDA topics with descending top-30 words, per-topic coherence, and document counts; LDA+GA topics with GA-selected words, per-topic coherence, and document counts; Full LLM topics with the parsed keywords and NULL coherence/document count.
- [ ] `topic_index` is stored as the 1-based index from the interpretation output, mapped to 0-based arrays when reading model outputs.
- [ ] Insertion runs in a single transaction: a failure while inserting topics rolls back the run so no partial run or orphan topics remain.
- [ ] Executing the notebook against the database yields exactly one run with 10 topics per method, verified with SQL.
