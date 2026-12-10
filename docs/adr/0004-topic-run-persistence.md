# One Topic Run per Notebook Execution

Each execution of the topic-modeling notebook is persisted as a single **Topic Run** with its interpreted **Topics** tagged by method (`lda`, `lda_ga`, `full_llm`) in Postgres, managed by Drizzle ORM. The run records the Saran count, topic count, top-word count, LLM model, and LDA/GA hyperparameters (`jsonb`); each topic records its method, 1-based index, label, interpretation, keywords (`text[]`), and optional coherence score and document count. Average coherence per method is derived by grouping topics, never stored.

## Considered Options

- **Per-method runs (`lda_runs`, `lda_ga_runs`, `full_llm_runs` or one run row per method)**: Gives each method a uniform run shape with its own average coherence, but one notebook execution produces three run rows, there is no single identity for the experiment, and readers must re-group rows to reconstruct one execution.
- **A single run row with topics stored as JSONB**: Easiest to insert, but individual topics, keywords, and coherence values cannot be filtered or compared in SQL without unpacking JSON in application code.
- **One run per execution with a normalized `topics` child table (chosen)**: One row per notebook execution preserves the experiment as the unit of record, the method discriminator keeps methods comparable in one query, and `text[]` keywords plus numeric metrics stay SQL-queryable. Method-specific metrics remain nullable for `full_llm`.
