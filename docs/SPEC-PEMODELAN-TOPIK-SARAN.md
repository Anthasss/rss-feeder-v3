# Spec: Topic Modeling Notebook for Saran Database

## Problem Statement

The existing topic modeling notebook (`Pemodelan_Topik_Samuel_optimized`) was built for DANA Google Play Store reviews loaded from a Google Drive CSV file and expects a `content` column. It also contains hardcoded DANA review topic lists, DANA/fintech-specific Gemini prompts, a hardcoded Gemini API key, and hardcoded evaluation arrays. Because of this, it cannot be run directly against the workspace's PostgreSQL **Saran** database without adapting the data source, column naming, file paths, and downstream LLM cells.

## Solution

Duplicate the topic modeling notebook into a dedicated **Saran** topic modeling notebook that queries all non-empty **Saran** rows directly from PostgreSQL (`DATABASE_URL` via Colab Secrets or environment variable), renames the working text column/references from `content` to `saran`, preserves the preprocessing + LDA + Genetic Algorithm (GA) pipeline and `result_df` summary, removes the outdated/hardcoded DANA evaluation cells, and dynamically wires the Gemini LLM topic extraction and interpretation cells to the generated **Saran** topics using `GEMINI_API_KEY` from Colab Secrets or environment variables.

## User Stories

1. As a researcher, I want a dedicated **Saran** topic modeling notebook so that the original DANA review notebook remains untouched as a reference.
2. As a researcher, I want the notebook to connect to PostgreSQL using `DATABASE_URL` from Colab Secrets (with an environment-variable fallback) so that credentials are never hardcoded in the notebook.
3. As a researcher, I want the notebook to load all non-empty **Saran** rows from the `saran` table without feed or date filtering so that the entire **Saran** corpus is modeled at once.
4. As a researcher, I want the notebook to use the `saran` column (and rename variable/column references from `content` to `saran`) so that the code is self-documenting and matches the database schema.
5. As a researcher, I want the notebook to load the shared Indonesian NLP dictionaries (`stopwords-id.txt`, `normalisasi.txt`, `pre-normalisasi.txt`) from a configurable `BASE_DIR` (defaulting to the Google Drive `Skripsi` folder) so that existing preprocessing resources are reused without duplication.
6. As a researcher, I want the notebook to save its preprocessed outputs as `saran_preprocessed.csv` and `saran_preprocessed_nocontent.csv` inside `BASE_DIR` so that DANA review artifacts are never overwritten.
7. As a researcher, I want the preprocessing pipeline (negation handling, normalization, pre-normalization, stemming, stopword removal) and the LDA + GA coherence optimization pipeline to run unchanged on the **Saran** corpus so that topic modeling methodology stays consistent.
8. As a researcher, I want the document-per-topic printout and charts to refer to `saran` rather than `ulasan` so that outputs accurately reflect the **Saran** domain.
9. As a researcher, I want the Gemini LLM interpretation cells (for LDA and LDA+GA) to dynamically consume the top words produced by the current run rather than hardcoded DANA topic lists so that interpretations always match the modeled **Saran** data.
10. As a researcher, I want the Full LLM topic extraction cell to upload `saran_preprocessed_nocontent.csv` and use a prompt framed around citizen-style **Saran** on Indonesian public issues/news rather than DANA app reviews so that extracted topics fit the domain.
11. As a researcher, I want the Full LLM interpretation cell to dynamically consume the topics extracted by the Full LLM step rather than a hardcoded topic list so that the end-to-end LLM pipeline is reproducible.
12. As a researcher, I want all Gemini client initializations to read `GEMINI_API_KEY` from Colab Secrets or environment variables so that no API key is hardcoded in the notebook.
13. As a researcher, I want the hardcoded DANA comparison plots and outdated text-export cells removed so that the notebook only contains working, relevant cells.
14. As a researcher, I want the final `result_df` table displaying each topic and its GA-optimized top words preserved so that I can inspect the resulting topics directly in the notebook.

## Implementation Decisions

- **Database Ingestion**: Replace the Google Drive CSV read with a PostgreSQL query (`psycopg2`) using a `get_database_url()` helper that checks Colab Secrets (`DATABASE_URL`) and falls back to `os.environ.get("DATABASE_URL")`. Select all rows from the `saran` table where `saran` is non-null and non-empty after trimming, without `FEED_IDS`, `ACTIVE_FEEDS_ONLY`, or date filters.
- **Column & Domain Naming**: Rename the working text column from `content` to `saran` across preprocessing, CSV export, and raw-vs-processed length comparison cells, and update printed labels from `ulasan` to `saran`.
- **Configurable Dictionary & Artifact Directory**: Introduce a `BASE_DIR` configuration variable (defaulting to the existing Google Drive `Skripsi` directory) for reading `stopwords-id.txt`, `normalisasi.txt`, and `pre-normalisasi.txt`, and for writing `saran_preprocessed.csv` and `saran_preprocessed_nocontent.csv`.
- **Pipeline Preservation**: Keep the Indonesian text preprocessing functions, vocabulary/document-term matrix construction, Gensim dictionary/word-cloud/frequency charts, LDA training, and GA coherence optimization (`build_cv_cache`, `fast_cv`, `cv_per_topic`, `pygad` loop) intact, along with the final `result_df` summary cell.
- **Dynamic LLM Wiring & Secret Handling**:
  - Replace hardcoded Gemini API keys with a `get_gemini_api_key()` helper reading `GEMINI_API_KEY` from Colab Secrets or `os.environ`.
  - Dynamically construct `daftar_topik` for the LDA interpretation cell from `lda_model.topic_word_` and `word_dict`.
  - Dynamically construct `daftar_topik` for the LDA+GA interpretation cell from `topics_top_words` and `word_dict`.
  - Update the Full LLM extraction cell to upload `saran_preprocessed_nocontent.csv` and reframe all LLM prompts from DANA financial app reviews to Indonesian citizen-style **Saran** on public issues derived from news **Articles**.
  - Dynamically pass the extracted Full LLM topics into the Full LLM interpretation cell.
- **Cleanup**: Remove the hardcoded DANA evaluation arrays, comparison line plots, and outdated text-file saving cells.

## Testing Decisions

- **Verification Seam**: Because this deliverable is an interactive Colab/Jupyter notebook rather than TypeScript application code, the verification seam is the notebook structure itself (valid `nbformat` JSON, Python syntax validity across all code cells, absence of hardcoded secrets or leftover DANA/ulasan/content references) plus a targeted smoke check of the SQL query and preprocessing function on a small sample DataFrame.
- **What Makes a Good Check**:
  - Parse the generated notebook JSON and verify every code cell compiles cleanly with `ast.parse`.
  - Verify no hardcoded `api_key` literals, `/content/drive/MyDrive/Skripsi/ulasan_dana_2026` paths, or `dataset_df['content']` references remain.
  - Verify `saran_preprocessed_nocontent.csv` is written before the Full LLM upload cell reads it.
  - Execute the SQL query (or a read-only count/sample check if `DATABASE_URL` is available in the local environment) and run the preprocessing helper on sample **Saran** strings to confirm the `saran` -> `pre_processed` transformation produces expected non-empty tokens.

## Out of Scope

- Filtering **Saran** rows by **Feed**, `is_active`, or **Article** date (`FEED_IDS`, `ACTIVE_FEEDS_ONLY`, `DATE_FROM`, `DATE_TO`).
- Modifying the original DANA topic modeling notebook (`Pemodelan_Topik_Samuel_optimized.ipynb`).
- Changing the LDA hyperparameters, Genetic Algorithm operators, or Indonesian preprocessing rules.
- Exporting topic modeling results back into the PostgreSQL database or building a web UI for topics.

## Further Notes

- The PostgreSQL connection pattern mirrors the existing `rss_saran_dataset_v3` notebook in `notebooks/rss_to_saran/`, simplified to query the `saran` table directly without filters.
- No changes to `GLOSSARY.md` or new ADRs are required, as this reuses the existing **Saran** domain concept and is a reversible notebook duplication.
