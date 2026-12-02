import { relations } from 'drizzle-orm'
import {
  boolean,
  index,
  integer,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  unique,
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
    articleId: integer('article_id')
      .notNull()
      .references(() => articles.id, { onDelete: 'cascade' }),
    masalah: text('masalah').notNull(),
    saran: text('saran').notNull(),
    buktiKutipan: text('bukti_kutipan').notNull(),
    persona: text('persona').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index('saran_article_id_idx').on(table.articleId)],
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
  saran: many(saran),
}))

export const fetchRunsRelations = relations(fetchRuns, ({ one }) => ({
  feed: one(feeds, {
    fields: [fetchRuns.feedId],
    references: [feeds.id],
  }),
}))

export const saranRelations = relations(saran, ({ one }) => ({
  article: one(articles, {
    fields: [saran.articleId],
    references: [articles.id],
  }),
}))

export type Feed = typeof feeds.$inferSelect
export type NewFeed = typeof feeds.$inferInsert

export type Article = typeof articles.$inferSelect
export type NewArticle = typeof articles.$inferInsert

export type FetchRun = typeof fetchRuns.$inferSelect
export type NewFetchRun = typeof fetchRuns.$inferInsert

export type Saran = typeof saran.$inferSelect
export type NewSaran = typeof saran.$inferInsert
export type SaranStatus = (typeof saranStatusEnum.enumValues)[number]
