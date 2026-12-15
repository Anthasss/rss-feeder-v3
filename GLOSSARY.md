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
A citizen-style suggestion paired with the underlying public problem and a verbatim quote, derived from an **Article** for the suggestion-box dataset.
_Avoid_: Suggestion, recommendation, comment, feedback

**Topic Run**:
A recorded execution of the topic-modeling notebook over a snapshot of **Saran**, capturing its parameters and the interpreted **Topics** produced by every method in that execution.
_Avoid_: Experiment, job, execution

**Topic**:
A numbered cluster of keywords produced by one modeling method within a **Topic Run**, paired with its LLM-generated label, one-sentence interpretation, and optional coherence and document-count metrics.
_Avoid_: Cluster, theme, category

**SINTA Author**:
A researcher record from the SINTA (Science and Technology Index) database, uniquely identified by a numeric SINTA ID, with name and department affiliation. Imported in bulk from CSV and stored in the `sinta_authors` table.
_Avoid_: Researcher, scholar, profile

**SINTA Publication**:
A scholarly publication record from the SINTA database linked to a **SINTA Author** via foreign key. Contains bibliographic metadata including the original title, optional Indonesian and English title translations (`title_indonesian`, `title_english`), year, venue, citation count, quartile ranking, source (e.g., Google Scholar), URL, and pagination. Only publications whose SINTA ID matches an existing **SINTA Author** are imported. Stored in the `sinta_publications` table.
_Avoid_: Paper, article (use **Article** for feed-collected content), document
