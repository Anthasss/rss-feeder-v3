# 01: Duplicate notebook with PostgreSQL Saran ingestion and LDA+GA pipeline

**What to build:** A duplicated topic modeling notebook for **Saran** that connects to PostgreSQL via `DATABASE_URL` (Colab Secrets with environment-variable fallback), loads all non-empty `saran` rows without filtering, renames `content` and `ulasan` references to `saran`, reads the shared Indonesian NLP dictionaries from a configurable `BASE_DIR`, saves preprocessed outputs under `saran`-specific filenames, and runs the full preprocessing, LDA, Genetic Algorithm optimization, and `result_df` summary end-to-end.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Duplicated **Saran** topic modeling notebook exists alongside the original DANA notebook, leaving the original notebook untouched.
- [ ] Database connection uses `DATABASE_URL` from Colab Secrets (falling back to environment variable) via `psycopg2` and selects all non-null, non-empty `saran` rows without feed or date filters.
- [ ] All working column and label references to `content` and `ulasan` are renamed to `saran`.
- [ ] Shared Indonesian NLP dictionaries (`stopwords-id`, `normalisasi`, `pre-normalisasi`) are loaded from a configurable `BASE_DIR` defaulting to the existing Google Drive `Skripsi` directory.
- [ ] Preprocessed results are saved as `saran_preprocessed` and `saran_preprocessed_nocontent` CSVs inside `BASE_DIR` without overwriting DANA artifacts.
- [ ] Preprocessing, vocabulary/document-term matrix construction, LDA training, Genetic Algorithm coherence optimization, and `result_df` summary cells compile cleanly as valid Python.
