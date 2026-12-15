## Problem Statement

After running the author–topic similarity notebooks, the results exist only inside Colab and in CSV files. Once the notebook session is gone, there is no record of which lecturer was ranked highly for which topic, which publications supported that ranking, what prior was used, or which parameters (method, title language, K) produced the output. The CSV filenames do not encode K or the estimator version, so runs overwrite each other, and the app has no lecturer-side counterpart to the Topic Runs page: the topics are visible, the similarity analysis is not.

## Solution

Persist each similarity-analysis execution as a run in Postgres and show it in the app on a Similarity Analysis page that mirrors the Topic Runs page. The page has a sidebar whose title toggles between run metadata and the run history list, and a content area that, for each topic, shows the topic label and interpretation, the prior, and the top 10 lecturers with their department, their supporting publications, and each publication's score. The notebook writes the run, the 100 ranking rows and the supporting-publication links directly to the database in one transaction. No files, embeddings or full ranking matrix are stored; author, topic and publication data are referenced by id and joined for display.

## User Stories

1. As a thesis researcher, I want every similarity notebook execution saved as its own run, so that I can revisit an old output months later without rerunning the notebook.
2. As a thesis researcher, I want each saved run to have an id and a creation timestamp, so that I can tell runs apart in the history list.
3. As a thesis researcher, I want the run to record the selected topic method, so that `lda`, `lda_ga` and `full_llm` outputs are not confused.
4. As a thesis researcher, I want the run to record the publication-title language, so that I know whether the embedding used Indonesian, English or original titles.
5. As a thesis researcher, I want the run to record K, so that I know how many publications were used per lecturer score.
6. As a thesis researcher, I want the run to record the Topic Run id it consumed, so that I can trace the topics back to their source.
7. As a thesis researcher, I want the sidebar to show the saran count of that Topic Run, so that I know how much input data the topics were built from.
8. As a thesis researcher, I want the sidebar to show the topic count of that Topic Run, so that I know the expected number of topics.
9. As a thesis researcher, I want saran and topic counts to come from the Topic Run rather than being copied into the similarity run, so that the two tables cannot disagree.
10. As an app user, I want the sidebar title "Similarity Analysis" to toggle between metadata and history, so that the sidebar stays compact.
11. As an app user, I want the history list ordered newest-first, so that the latest run is easy to find.
12. As an app user, I want to load more history entries, so that an old run is still reachable after many executions.
13. As an app user, I want selecting a run to close the history view automatically, so that I immediately see the selected output.
14. As an app user, I want the selected run to be addressable in the URL, so that I can bookmark or reopen a specific run.
15. As an app user, I want the newest run selected by default when none is specified, so that the page is useful immediately.
16. As an app user, I want a Refresh action for the selected run, so that I can reread it after the notebook adds data.
17. As an app user, I want each topic section to show the topic label, so that I know what the topic is about.
18. As an app user, I want each topic section to show the interpretation, so that I understand how the topic was described.
19. As an app user, I want each topic section to show the prior, so that I can judge how shrinkage affected the scores.
20. As an app user, I want the top 10 lecturers per topic in rank order, so that I see the strongest matches first.
21. As an app user, I want each lecturer's headline score, so that I can compare them at a glance.
22. As an app user, I want each lecturer's department, so that I know their affiliation.
23. As an app user, I want each lecturer's supporting publications, so that I can see why the lecturer was ranked highly.
24. As an app user, I want the similarity score of each supporting publication, so that I can see which publication contributed most.
25. As an app user, I want publication titles shown in the run's configured language with a fallback to the original title, so that the display matches the embedding input.
26. As an app user, I want publication links and years when available, so that I can open the source.
27. As an app user, I want a clear message when a lecturer has no supporting publications, so that an empty list is not mistaken for an error.
28. As an app user, I want an empty state when no similarity run exists, so that I know the notebook has not saved anything yet.
29. As an app user, I want a clear message for an invalid run id in the URL, so that I can correct it.
30. As an app user, I want a clear message when a requested run no longer exists, so that I can pick another one.
31. As an app user, I want loading and error feedback while a run is fetched, so that I know what is happening.
32. As an app user, I want the Similarity Analysis page to look and behave like the Topic Runs page, so that I do not have to learn a second interaction model.
33. As a notebook operator, I want the save step to write everything in one transaction, so that a failure never leaves a half-saved run.
34. As a notebook operator, I want the write to use a restricted credential, so that a bug in the save cell cannot modify or delete the source tables.
35. As a notebook operator, I want the run's parameters and metrics stored as structured metadata, so that I can recreate the run or reason about its score distribution later.
36. As a thesis researcher, I want the app to be read-only for similarity runs, so that the notebook remains the single writer and history cannot be edited accidentally.
37. As a thesis researcher, I want reruns to be appended as separate runs rather than overwriting history, so that a nondeterministic GA rerun is not lost.
38. As a thesis researcher, I want deleting a Topic Run, topic, author or publication to be blocked while a similarity run references it, so that history cannot silently disappear.
39. As a thesis researcher, I want the full score-distribution summary preserved in the run even though only top 10 rows are stored, so that I still have a record of the overall ranking.
40. As a thesis researcher, I want the topic sections ordered consistently by topic index, so that runs with the same topics are easy to compare visually.

## Implementation Decisions

- **Data model.** Three tables: `similarity_runs`, `similarity_run_rankings`, and `similarity_run_ranking_publications`.
- **`similarity_runs`** holds `id`, `created_at`, `notebook`, `notebook_version`, `topic_run_id`, `method`, `title_language`, `k_top`, `topic_priors`, `params`, `metrics`, `config_hash`, and `notes`. It also holds a foreign key to `topic_runs` with `ON DELETE RESTRICT`.
- **No similarity-topic table.** Topics are already keyed by `run_id` and `method`, and the similarity run stores both, so the topic set, label and interpretation are fetched with a join. The only per-topic value that is not in `topics` is the prior, which is stored as a JSONB list of `{ topicId, prior }` on the run. There is no per-run topic table.
- **Topic priors.** The prior is computed per run from the embedding scores and cannot be derived from the stored rows, so it must be persisted. It lives in `topic_priors`, not duplicated on ranking rows.
- **`similarity_run_rankings`** holds only `run_id`, `topic_id`, `author_id`, `rank` and `shrunk_score`. The primary key is `(run_id, topic_id, rank)` and `(run_id, topic_id, author_id)` is unique. `author_id` references SINTA authors and `topic_id` references topics, both `ON DELETE RESTRICT`; `run_id` cascades from the run.
- **`similarity_run_ranking_publications`** holds `run_id`, `topic_id`, `rank`, `position`, `publication_id` and `similarity_score`. Its primary key is `(run_id, topic_id, rank, position)`, it references the ranking row by `(run_id, topic_id, rank)` with cascade, and it references SINTA publications with `ON DELETE RESTRICT`.
- **Only displayed output is stored.** Ten top lecturers per topic (100 rows per run) and up to K supporting publications per row are saved. The full 1,199-per-topic ranking, the lecturer–topic matrix, embeddings and CSV artifacts are not.
- **No author, topic or publication text is copied.** Names, departments, topic labels, interpretations, publication titles, URLs and years are joined from the canonical tables at read time. `title_language` selects the title column, with a fallback to the original title.
- **Counts are joined.** Saran count and topic count come from `topic_runs`; the similarity run stores only the Topic Run id.
- **Typed columns for what the page uses.** `method`, `title_language`, `k_top`, `topic_run_id` and `rank` are typed columns; the remaining notebook parameters live in `params`, and the summary values (score distribution, counts, runtime, input marker) live in `metrics`.
- **Append-only.** No unique constraint spans runs. Reruns create new rows, with `config_hash` and `notes` available to distinguish identical configurations.
- **Write path.** The notebook connects with `psycopg2`, opens a single transaction, inserts the run and reads back its id, then inserts the 100 rankings and the publication links. It commits only if everything succeeds. It uses a restricted write role and the direct (unpooled) Neon connection string. There is no ingest API and no Vercel write path.
- **Read path.** The server layer follows the existing core/repository/server-function split: a repository interface, pure list and detail functions with validation, and thin authenticated server functions. The route validates a `run` search parameter, loads the first history page and the requested run, and renders the page.
- **Page composition.** A Similarity Analysis route, a run sidebar with the title toggle, a metadata card, and topic sections. Sections are feature components, not one large route file.
- **No ranking pagination.** The detail payload is small (100 ranking rows plus supporting links), so one server call returns the whole run. Only the history list is paginated, using a page-size constant alongside the existing ones.
- **Detail payload shape.** The run detail includes the run metadata, the joined Topic Run counts, and an ordered list of topics with `topicId`, label, interpretation, prior, and top-10 lecturers containing `rank`, author identity, department, score, and supporting publications with title, URL, year and score.
- **Database migration.** The three tables and their constraints are added through a Drizzle migration; the app never creates them at runtime.

## Testing Decisions

- A good test asserts externally visible behavior through a public seam: the returned page or detail data, the rendered UI, or the database constraints. It does not assert private helpers, SQL text, or component internals.
- **Seam 1 (highest, primary): the similarity server core.** Test list and detail functions with an in-memory repository: newest-first ordering with id tie-break, pagination metadata and boundaries, invalid page rejection, detail assembly (joined counts, topic order, priors, lecturer order, publication order), missing run returning null, and invalid run id rejection. Prior art: the Topic Runs server tests.
- **Seam 2: the Similarity Analysis route component.** Mock the server functions and the router factory, render the page, and assert: metadata fields, title toggle between metadata and history, selecting a run updates the content, empty state, invalid-run and not-found messages, and error feedback. Prior art: the Topics route tests.
- **Seam 3: the database schema.** Extend the existing schema tests to assert table names, key columns, foreign keys with their delete actions, the primary/unique constraints, and the created-at index. Prior art: the existing schema tests.
- **Manual verification outside the app suite:** run the notebook save cell, confirm 1 run + 100 rankings + the expected publication links; force an error after the run insert and confirm nothing is committed; rerun and confirm a second run appears.
- The proposed seams are these three (server core, route page, schema), with the server core as the essential one.

## Out of Scope

- Storing or serving the full 1,199-per-topic ranking, the lecturer–topic matrix or the heatmap.
- Storing embeddings, model weights or any CSV/file artifact.
- A comparison or diff view between runs.
- Searching for authors outside the stored top 10.
- Editing or deleting similarity runs from the app.
- An API endpoint for notebook ingestion.
- Running the notebook or triggering the analysis from the app.
- The K-sensitivity sweep notebook.
- Backfilling historical runs from old CSVs.
- Snapshotting author names, topic labels or publication titles (they are joined live).
- Authentication or authorization changes beyond reusing the existing middleware for the page and server functions.

## Further Notes

- `topic_runs.num_topics` is per method (10), while the `topics` table holds 30 rows for a run with three methods. The sidebar's topic count uses the Topic Run field.
- The topic set for a similarity run is exactly `topics` filtered by `run_id = topic_run_id` and `method = run.method`.
- The page will show current names and labels because they are joined. If historical spelling becomes important, a snapshot can be added later.
- The notebook must be updated to compute the prior and the supporting publication list and to write the rows; the existing v7/v8 CSVs are not imported.
- Ranks are stored as produced so that ties or notebook ordering are preserved.
- The ranking row's headline score is `shrunk_score`; the publication rows carry their own similarity scores. No other aggregate columns are stored.
- Notebook version for the save cell is v9.