import { getTableConfig } from 'drizzle-orm/pg-core'
import { describe, expect, it } from 'vitest'
import {
  articles,
  feeds,
  fetchRunStatusEnum,
  fetchRunTriggerEnum,
  fetchRuns,
  saran,
  saranStatusEnum,
} from './schema'

describe('Database schema', () => {
  it('defines feeds table with expected columns and unique url', () => {
    const config = getTableConfig(feeds)
    expect(config.name).toBe('feeds')

    const columnNames = config.columns.map((c) => c.name)
    expect(columnNames).toEqual([
      'id',
      'url',
      'title',
      'description',
      'site_url',
      'is_active',
      'last_fetched_at',
      'created_at',
      'updated_at',
    ])

    const urlColumn = config.columns.find((c) => c.name === 'url')
    expect(urlColumn?.isUnique).toBe(true)
  })

  it('defines articles table with unique (feed_id, external_id) and cascade delete FK', () => {
    const config = getTableConfig(articles)
    expect(config.name).toBe('articles')

    const columnNames = config.columns.map((c) => c.name)
    expect(columnNames).toEqual([
      'id',
      'feed_id',
      'external_id',
      'title',
      'url',
      'author',
      'content_html',
      'content_text',
      'published_at',
      'collected_at',
      'saran_status',
      'saran_error',
      'saran_processed_at',
    ])

    expect(saranStatusEnum.enumValues).toEqual([
      'pending',
      'completed',
      'no_problem',
      'error',
    ])

    const saranStatusColumn = config.columns.find(
      (c) => c.name === 'saran_status',
    )
    expect(saranStatusColumn?.default).toBe('pending')
    expect(saranStatusColumn?.notNull).toBe(true)

    const indexNames = config.indexes.map((idx) => idx.config.name)
    expect(indexNames).toContain('articles_saran_status_idx')

    const uniqueKeys = config.uniqueConstraints.map((u) =>
      u.columns.map((c) => c.name),
    )
    expect(uniqueKeys).toContainEqual(['feed_id', 'external_id'])
    expect(uniqueKeys).toContainEqual(['url'])

    const urlUnique = config.uniqueConstraints.find(
      (u) => u.columns.length === 1 && u.columns[0]?.name === 'url',
    )
    expect(urlUnique?.nullsNotDistinct).toBe(false)

    expect(config.foreignKeys).toHaveLength(1)
    expect(config.foreignKeys[0]?.onDelete).toBe('cascade')
  })

  it('defines fetch_runs table with status/trigger enums, timing, counts, and cascade delete FK', () => {
    const config = getTableConfig(fetchRuns)
    expect(config.name).toBe('fetch_runs')

    const columnNames = config.columns.map((c) => c.name)
    expect(columnNames).toEqual([
      'id',
      'feed_id',
      'status',
      'trigger',
      'started_at',
      'finished_at',
      'duration_ms',
      'added_count',
      'skipped_count',
      'error_message',
    ])

    expect(fetchRunStatusEnum.enumValues).toEqual(['success', 'error'])
    expect(fetchRunTriggerEnum.enumValues).toEqual(['manual', 'cron'])

    expect(config.foreignKeys).toHaveLength(1)
    expect(config.foreignKeys[0]?.onDelete).toBe('cascade')
  })

  it('defines saran table with article_id cascade delete FK and expected columns', () => {
    const config = getTableConfig(saran)
    expect(config.name).toBe('saran')

    const columnNames = config.columns.map((c) => c.name)
    expect(columnNames).toEqual([
      'id',
      'article_id',
      'masalah',
      'saran',
      'bukti_kutipan',
      'persona',
      'created_at',
    ])

    expect(config.foreignKeys).toHaveLength(1)
    expect(config.foreignKeys[0]?.onDelete).toBe('cascade')

    const indexNames = config.indexes.map((idx) => idx.config.name)
    expect(indexNames).toContain('saran_article_id_idx')
  })
})
