# RSS Feed Collector

A single-workspace collector for subscribing to RSS and Atom **Feeds**, storing unique **Articles**, and tracking **Fetch Runs**.

## Language

**Feed**:
An RSS or Atom subscription identified by its URL, which can be active or disabled and produces **Articles** when collected.
_Avoid_: Source, channel, subscription

**Article**:
A single published entry collected from a **Feed**, uniquely identified across the workspace by its canonical URL (or within its **Feed** when no URL is present) so duplicates are never stored.
_Avoid_: Item, post, entry, story

**Fetch Run**:
A recorded execution of collecting a single **Feed**, capturing its status, timing, error details, and how many **Articles** were added or skipped.
_Avoid_: Sync, job, crawl, scrape

**Saran**:
A citizen-style suggestion stored as plain text with its creation time, written either by a person or derived from an **Article** for the suggestion-box dataset.
_Avoid_: Suggestion, recommendation, comment, feedback

**Generated Saran**:
A **Saran** produced by the model from an **Article**, carrying the generation metadata in a one-to-one child record: the source **Article**, the public problem (`masalah`), a verbatim supporting quote (`bukti_kutipan`), and the writer **Persona** recorded as a plain-text snapshot at generation time — not a live reference to the Persona catalog, so editing or deleting a catalog entry never changes existing Generated Saran or their Persona filter values.
_Avoid_: AI suggestion, synthetic Saran

**Persona**:
A saved Indonesian writing-style description in the database-backed catalog, used as one `Penulis` when generating **Generated Saran**. Personas have a description plus creation and last-updated timestamps, are unique case-insensitively, and are listed in ascending id order so seeded styles stay stable.
_Avoid_: Writer profile, style preset, character

**Manual Saran**:
A **Saran** without **Generated Saran** metadata, written by a human in the kotak saran app and stored without an **Article**, problem, quote, or persona.
_Avoid_: User Saran, human suggestion

**Topic Run**:
A recorded execution of the topic-modeling notebook over a snapshot of **Saran**, capturing its parameters and the interpreted **Topics** produced by every method in that execution.
_Avoid_: Experiment, job, execution

**Topic**:
A numbered cluster of keywords produced by one modeling method within a **Topic Run**, paired with its LLM-generated label, one-sentence interpretation, and optional coherence and document-count metrics.
_Avoid_: Cluster, theme, category

**Similarity Run**:
A recorded execution of the similarity analysis notebook (`Pemetaan_Author_Topic_v10_qwen.ipynb`) over the **Topics** of one **Topic Run**, capturing its method, title language, K, topic priors, and the notebook name and external URL recorded by that notebook.
_Avoid_: Experiment, job, execution

**Notebook**:
The named notebook file and external URL recorded as free text on a **Topic Run** or **Similarity Run** by the external notebook that produced it; it is not a stored entity with its own ID, and "last used" refers to the **Notebook** on the newest run rather than a separate usage log.
_Avoid_: Notebook registry, usage log, script

**SINTA Author**:
A researcher record from the SINTA (Science and Technology Index) database, uniquely identified by a numeric SINTA ID, with name and department affiliation. Imported in bulk from CSV and stored in the `sinta_authors` table.
_Avoid_: Researcher, scholar, profile

**SINTA Publication**:
A scholarly publication record from the SINTA database linked to a **SINTA Author** via foreign key. Contains bibliographic metadata including the original title, optional Indonesian and English title translations (`title_indonesian`, `title_english`), year, venue, citation count, quartile ranking, source (e.g., Google Scholar), URL, and pagination. Only publications whose SINTA ID matches an existing **SINTA Author** are imported. Stored in the `sinta_publications` table.
_Avoid_: Paper, article (use **Article** for feed-collected content), document

**Title Language**:
The language variant of a **SINTA Publication** title shown to a reader: the original title, or its Indonesian or English translation. A translation that is missing or empty falls back to the original title, so a title is always shown.
_Avoid_: Language filter, locale
