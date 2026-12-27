import { relations, sql } from 'drizzle-orm'
import {
  boolean,
  doublePrecision,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  unique,
  uniqueIndex,
} from 'drizzle-orm/pg-core'

export const fetchRunStatusEnum = pgEnum('fetch_run_status', [
  'success',
  'error',
])

export const fetchRunTriggerEnum = pgEnum('fetch_run_trigger', [
  'manual',
  'cron',
])

export const saranStatusEnum = pgEnum('saran_status', [
  'pending',
  'completed',
  'no_problem',
  'error',
])

export const topicMethodEnum = pgEnum('topic_method', [
  'lda',
  'lda_ga',
  'full_llm',
])

export const titleLanguageEnum = pgEnum('title_language', [
  'indonesian',
  'english',
  'original',
])

export const sintaImportStatusEnum = pgEnum('sinta_import_status', [
  'success',
  'error',
])

export const feeds = pgTable('feeds', {
  id: serial('id').primaryKey(),
  url: text('url').notNull().unique(),
  title: text('title').notNull(),
  description: text('description'),
  siteUrl: text('site_url'),
  isActive: boolean('is_active').notNull().default(true),
  lastFetchedAt: timestamp('last_fetched_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
})

export const articles = pgTable(
  'articles',
  {
    id: serial('id').primaryKey(),
    feedId: integer('feed_id')
      .notNull()
      .references(() => feeds.id, { onDelete: 'cascade' }),
    externalId: text('external_id').notNull(),
    title: text('title').notNull(),
    url: text('url'),
    author: text('author'),
    contentHtml: text('content_html'),
    contentText: text('content_text'),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    collectedAt: timestamp('collected_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    saranStatus: saranStatusEnum('saran_status').notNull().default('pending'),
    saranError: text('saran_error'),
    saranProcessedAt: timestamp('saran_processed_at', { withTimezone: true }),
  },
  (table) => [
    unique('articles_feed_id_external_id_unique').on(
      table.feedId,
      table.externalId,
    ),
    unique('articles_url_unique').on(table.url),
    index('articles_feed_id_idx').on(table.feedId),
    index('articles_published_at_idx').on(table.publishedAt),
    index('articles_collected_at_idx').on(table.collectedAt),
    index('articles_saran_status_idx').on(table.saranStatus),
  ],
)

export const fetchRuns = pgTable(
  'fetch_runs',
  {
    id: serial('id').primaryKey(),
    feedId: integer('feed_id')
      .notNull()
      .references(() => feeds.id, { onDelete: 'cascade' }),
    status: fetchRunStatusEnum('status').notNull(),
    trigger: fetchRunTriggerEnum('trigger').notNull(),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
    durationMs: integer('duration_ms'),
    addedCount: integer('added_count').notNull().default(0),
    skippedCount: integer('skipped_count').notNull().default(0),
    errorMessage: text('error_message'),
  },
  (table) => [
    index('fetch_runs_feed_id_idx').on(table.feedId),
    index('fetch_runs_started_at_idx').on(table.startedAt),
  ],
)

export const saran = pgTable(
  'saran',
  {
    id: serial('id').primaryKey(),
    saran: text('saran').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index('saran_created_at_idx').on(table.createdAt)],
)

export const generatedSaran = pgTable(
  'generated_saran',
  {
    saranId: integer('saran_id')
      .primaryKey()
      .references(() => saran.id, { onDelete: 'cascade' }),
    articleId: integer('article_id')
      .notNull()
      .references(() => articles.id, { onDelete: 'cascade' }),
    masalah: text('masalah').notNull(),
    buktiKutipan: text('bukti_kutipan').notNull(),
    persona: text('persona').notNull(),
  },
  (table) => [index('generated_saran_article_id_idx').on(table.articleId)],
)

export const personas = pgTable(
  'personas',
  {
    id: serial('id').primaryKey(),
    description: text('description').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex('personas_description_lower_unique').on(
      sql`lower(${table.description})`,
    ),
  ],
)

export const topicRuns = pgTable(
  'topic_runs',
  {
    id: serial('id').primaryKey(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    saranCount: integer('saran_count').notNull(),
    numTopics: integer('num_topics').notNull(),
    nTopWords: integer('n_top_words').notNull(),
    llmModel: text('llm_model').notNull(),
    hyperparameters: jsonb('hyperparameters').notNull(),
    notebook: text('notebook').notNull().default(''),
    notebookUrl: text('notebook_url').notNull().default(''),
  },
  (table) => [index('topic_runs_created_at_idx').on(table.createdAt)],
)

export const similarityRuns = pgTable(
  'similarity_runs',
  {
    id: serial('id').primaryKey(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    notebook: text('notebook').notNull(),
    notebookUrl: text('notebook_url').notNull().default(''),
    topicRunId: integer('topic_run_id')
      .notNull()
      .references(() => topicRuns.id, { onDelete: 'restrict' }),
    method: topicMethodEnum('method').notNull(),
    titleLanguage: titleLanguageEnum('title_language').notNull(),
    kTop: integer('k_top').notNull(),
    topicPriors: jsonb('topic_priors')
      .$type<{ topicId: number; prior: number }[]>()
      .notNull(),
  },
  (table) => [
    index('similarity_runs_created_at_idx').on(table.createdAt),
    index('similarity_runs_topic_run_id_idx').on(table.topicRunId),
  ],
)

export const topics = pgTable(
  'topics',
  {
    id: serial('id').primaryKey(),
    runId: integer('run_id')
      .notNull()
      .references(() => topicRuns.id, { onDelete: 'cascade' }),
    method: topicMethodEnum('method').notNull(),
    topicIndex: integer('topic_index').notNull(),
    label: text('label').notNull(),
    interpretation: text('interpretation').notNull(),
    keywords: text('keywords').array().notNull(),
    coherenceScore: doublePrecision('coherence_score'),
    docCount: integer('doc_count'),
  },
  (table) => [
    unique('topics_run_id_method_topic_index_unique').on(
      table.runId,
      table.method,
      table.topicIndex,
    ),
    index('topics_run_id_idx').on(table.runId),
    index('topics_method_idx').on(table.method),
  ],
)

export const sintaAuthors = pgTable(
  'sinta_authors',
  {
    id: serial('id').primaryKey(),
    name: text('name').notNull(),
    department: text('department').notNull(),
    sintaId: integer('sinta_id').notNull().unique(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [index('sinta_authors_department_idx').on(table.department)],
)

export const sintaPublications = pgTable(
  'sinta_publications',
  {
    id: serial('id').primaryKey(),
    authorId: integer('author_id')
      .notNull()
      .references(() => sintaAuthors.id, { onDelete: 'cascade' }),
    sintaId: integer('sinta_id').notNull(),
    authorName: text('author_name').notNull(),
    department: text('department'),
    source: text('source'),
    title: text('title').notNull(),
    titleIndonesian: text('title_indonesian'),
    titleEnglish: text('title_english'),
    year: integer('year'),
    venue: text('venue'),
    cited: text('cited'),
    quartile: text('quartile'),
    url: text('url'),
    meta: text('meta'),
    page: integer('page'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [index('sinta_publications_author_id_idx').on(table.authorId)],
)

export const similarityRunRankings = pgTable(
  'similarity_run_rankings',
  {
    runId: integer('run_id')
      .notNull()
      .references(() => similarityRuns.id, { onDelete: 'cascade' }),
    topicId: integer('topic_id')
      .notNull()
      .references(() => topics.id, { onDelete: 'restrict' }),
    authorId: integer('author_id')
      .notNull()
      .references(() => sintaAuthors.id, { onDelete: 'restrict' }),
    rank: integer('rank').notNull(),
    shrunkScore: doublePrecision('shrunk_score').notNull(),
  },
  (table) => [
    primaryKey({
      name: 'similarity_run_rankings_pk',
      columns: [table.runId, table.topicId, table.rank],
    }),
    unique('similarity_run_rankings_run_topic_author_unique').on(
      table.runId,
      table.topicId,
      table.authorId,
    ),
  ],
)

export const similarityRunRankingPublications = pgTable(
  'similarity_run_ranking_publications',
  {
    runId: integer('run_id').notNull(),
    topicId: integer('topic_id').notNull(),
    rank: integer('rank').notNull(),
    position: integer('position').notNull(),
    publicationId: integer('publication_id')
      .notNull()
      .references(() => sintaPublications.id, { onDelete: 'restrict' }),
    similarityScore: doublePrecision('similarity_score').notNull(),
  },
  (table) => [
    primaryKey({
      name: 'similarity_run_ranking_publications_pk',
      columns: [table.runId, table.topicId, table.rank, table.position],
    }),
    foreignKey({
      name: 'similarity_run_ranking_publications_ranking_fk',
      columns: [table.runId, table.topicId, table.rank],
      foreignColumns: [
        similarityRunRankings.runId,
        similarityRunRankings.topicId,
        similarityRunRankings.rank,
      ],
    }).onDelete('cascade'),
  ],
)

export const sintaPublicationImports = pgTable(
  'sinta_publication_imports',
  {
    id: serial('id').primaryKey(),
    importedAt: timestamp('imported_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    rowCount: integer('row_count').notNull(),
    status: sintaImportStatusEnum('status').notNull(),
    errorMessage: text('error_message'),
  },
  (table) => [
    index('sinta_publication_imports_imported_at_idx').on(table.importedAt),
  ],
)

export const sintaImports = pgTable(
  'sinta_imports',
  {
    id: serial('id').primaryKey(),
    importedAt: timestamp('imported_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    rowCount: integer('row_count').notNull(),
    status: sintaImportStatusEnum('status').notNull(),
    errorMessage: text('error_message'),
  },
  (table) => [index('sinta_imports_imported_at_idx').on(table.importedAt)],
)

export const feedsRelations = relations(feeds, ({ many }) => ({
  articles: many(articles),
  fetchRuns: many(fetchRuns),
}))

export const articlesRelations = relations(articles, ({ one, many }) => ({
  feed: one(feeds, {
    fields: [articles.feedId],
    references: [feeds.id],
  }),
  generatedSaran: many(generatedSaran),
}))

export const fetchRunsRelations = relations(fetchRuns, ({ one }) => ({
  feed: one(feeds, {
    fields: [fetchRuns.feedId],
    references: [feeds.id],
  }),
}))

export const saranRelations = relations(saran, ({ one }) => ({
  generated: one(generatedSaran, {
    fields: [saran.id],
    references: [generatedSaran.saranId],
  }),
}))

export const generatedSaranRelations = relations(
  generatedSaran,
  ({ one }) => ({
    saran: one(saran, {
      fields: [generatedSaran.saranId],
      references: [saran.id],
    }),
    article: one(articles, {
      fields: [generatedSaran.articleId],
      references: [articles.id],
    }),
  }),
)

export const topicRunsRelations = relations(topicRuns, ({ many }) => ({
  topics: many(topics),
}))

export const topicsRelations = relations(topics, ({ one }) => ({
  topicRun: one(topicRuns, {
    fields: [topics.runId],
    references: [topicRuns.id],
  }),
}))

export const sintaAuthorsRelations = relations(sintaAuthors, ({ many }) => ({
  publications: many(sintaPublications),
}))

export const sintaPublicationsRelations = relations(sintaPublications, ({ one }) => ({
  author: one(sintaAuthors, {
    fields: [sintaPublications.authorId],
    references: [sintaAuthors.id],
  }),
}))

export const sintaImportsRelations = relations(sintaImports, () => ({}))

export const sintaPublicationImportsRelations = relations(
  sintaPublicationImports,
  () => ({}),
)

export const similarityRunsRelations = relations(similarityRuns, ({ one, many }) => ({
  topicRun: one(topicRuns, {
    fields: [similarityRuns.topicRunId],
    references: [topicRuns.id],
  }),
  rankings: many(similarityRunRankings),
}))

export const similarityRunRankingsRelations = relations(
  similarityRunRankings,
  ({ one, many }) => ({
    run: one(similarityRuns, {
      fields: [similarityRunRankings.runId],
      references: [similarityRuns.id],
    }),
    topic: one(topics, {
      fields: [similarityRunRankings.topicId],
      references: [topics.id],
    }),
    author: one(sintaAuthors, {
      fields: [similarityRunRankings.authorId],
      references: [sintaAuthors.id],
    }),
    publications: many(similarityRunRankingPublications),
  }),
)

export const similarityRunRankingPublicationsRelations = relations(
  similarityRunRankingPublications,
  ({ one }) => ({
    ranking: one(similarityRunRankings, {
      fields: [
        similarityRunRankingPublications.runId,
        similarityRunRankingPublications.topicId,
        similarityRunRankingPublications.rank,
      ],
      references: [
        similarityRunRankings.runId,
        similarityRunRankings.topicId,
        similarityRunRankings.rank,
      ],
    }),
    publication: one(sintaPublications, {
      fields: [similarityRunRankingPublications.publicationId],
      references: [sintaPublications.id],
    }),
  }),
)

export type Feed = typeof feeds.$inferSelect
export type NewFeed = typeof feeds.$inferInsert

export type Article = typeof articles.$inferSelect
export type NewArticle = typeof articles.$inferInsert

export type FetchRun = typeof fetchRuns.$inferSelect
export type NewFetchRun = typeof fetchRuns.$inferInsert

export type Saran = typeof saran.$inferSelect
export type NewSaran = typeof saran.$inferInsert
export type GeneratedSaran = typeof generatedSaran.$inferSelect
export type NewGeneratedSaran = typeof generatedSaran.$inferInsert
export type SaranStatus = (typeof saranStatusEnum.enumValues)[number]

export type Persona = typeof personas.$inferSelect
export type NewPersona = typeof personas.$inferInsert

export type TopicRun = typeof topicRuns.$inferSelect
export type NewTopicRun = typeof topicRuns.$inferInsert
export type TopicMethod = (typeof topicMethodEnum.enumValues)[number]

export type Topic = typeof topics.$inferSelect
export type NewTopic = typeof topics.$inferInsert

export type SintaAuthor = typeof sintaAuthors.$inferSelect
export type NewSintaAuthor = typeof sintaAuthors.$inferInsert
export type SintaImport = typeof sintaImports.$inferSelect
export type NewSintaImport = typeof sintaImports.$inferInsert
export type SintaImportStatus = (typeof sintaImportStatusEnum.enumValues)[number]

export type SintaPublication = typeof sintaPublications.$inferSelect
export type NewSintaPublication = typeof sintaPublications.$inferInsert
export type SintaPublicationImport = typeof sintaPublicationImports.$inferSelect
export type NewSintaPublicationImport =
  typeof sintaPublicationImports.$inferInsert

export type SimilarityRun = typeof similarityRuns.$inferSelect
export type NewSimilarityRun = typeof similarityRuns.$inferInsert
export type TitleLanguage = (typeof titleLanguageEnum.enumValues)[number]

export type SimilarityRunRanking = typeof similarityRunRankings.$inferSelect
export type NewSimilarityRunRanking =
  typeof similarityRunRankings.$inferInsert

export type SimilarityRunRankingPublication =
  typeof similarityRunRankingPublications.$inferSelect
export type NewSimilarityRunRankingPublication =
  typeof similarityRunRankingPublications.$inferInsert
