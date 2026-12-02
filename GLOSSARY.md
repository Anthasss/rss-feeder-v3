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
