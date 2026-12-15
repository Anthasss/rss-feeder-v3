# 04: Notebook persistence of a Similarity Run

## What to build

The v9 save cell computes per-topic priors, the top 10 per topic and each lecturer's supporting publications, then writes the run, the 100 rankings and the publication links in one `psycopg2` transaction using the restricted write credential. A rerun appends a new run and prints its id. Verified manually by row counts, a forced failure showing rollback, a rerun creating a second run, and the result appearing on the page.

## Blocked by

03-supporting-publications-and-scores

## Acceptance criteria

- [x] Notebook v9 (`Pemetaan_Author_Topic_v9_qwen.ipynb`) adds a save cell at the end
- [x] Save cell uses `psycopg2` with the direct (unpooled) Neon connection string from a restricted write credential (not the full-privilege `DATABASE_URL`)
- [x] Single transaction (`with conn:`): insert into `similarity_runs`, read back `id`, insert 100 rows into `similarity_run_rankings`, insert publication links into `similarity_run_ranking_publications`
- [x] `similarity_runs` row includes: `notebook='Pemetaan_Author_Topic_v9_qwen.ipynb'`, `notebook_version='v9'`, `topic_run_id` from the consumed topic run, `method`, `title_language`, `k_top`, `topic_priors` (array of 10 {topicId, prior}), `params` (remaining notebook config), `metrics` (score distribution, counts, runtime, input marker: publication/author counts, max publication id, latest import id), `config_hash`, `notes`
- [x] Rankings: exactly 10 rows per topic (100 total), with `rank` 1–10, `shrunk_score`
- [x] Publication links: up to K per lecturer, with `position` 1..K, `similarity_score`
- [x] On any error, transaction rolls back, nothing committed
- [x] Rerun appends a second run with new id; both visible in history
- [ ] Manual verification: run save cell, `SELECT count(*) FROM similarity_runs` = 1, `SELECT count(*) FROM similarity_run_rankings` = 100, `SELECT count(*) FROM similarity_run_ranking_publications` ≈ 100*K
- [ ] Manual verification: force error after run insert (e.g., divide by zero), confirm zero rows in all three tables
- [ ] Manual verification: rerun, confirm second run appears, page shows both in history
- [ ] Printed run id matches the page URL `run` param

## Status

ready-for-agent
