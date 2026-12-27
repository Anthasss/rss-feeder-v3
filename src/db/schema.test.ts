import { getTableConfig } from 'drizzle-orm/pg-core'
import { describe, expect, it } from 'vitest'
import {
  articles,
  feeds,
  fetchRunStatusEnum,
  fetchRunTriggerEnum,
  fetchRuns,
  generatedSaran,
  personas,
  saran,
  saranStatusEnum,
  sintaAuthors,
  sintaImportStatusEnum,
  sintaImports,
  sintaPublications,
  similarityRunRankingPublications,
  similarityRunRankings,
  similarityRuns,
  titleLanguageEnum,
  topicMethodEnum,
  topicRuns,
  topics,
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

  it('defines saran table with only text and created_at plus a created_at index', () => {
    const config = getTableConfig(saran)
    expect(config.name).toBe('saran')

    const columnNames = config.columns.map((c) => c.name)
    expect(columnNames).toEqual(['id', 'saran', 'created_at'])

    const saranColumn = config.columns.find((c) => c.name === 'saran')
    expect(saranColumn?.notNull).toBe(true)

    const createdAt = config.columns.find((c) => c.name === 'created_at')
    expect(createdAt?.notNull).toBe(true)
    expect(createdAt?.hasDefault).toBe(true)

    expect(config.foreignKeys).toHaveLength(0)

    const indexNames = config.indexes.map((idx) => idx.config.name)
    expect(indexNames).toContain('saran_created_at_idx')
  })

  it('defines generated_saran table with saran_id primary key, cascade FKs, and article_id index', () => {
    const config = getTableConfig(generatedSaran)
    expect(config.name).toBe('generated_saran')

    const columnNames = config.columns.map((c) => c.name)
    expect(columnNames).toEqual([
      'saran_id',
      'article_id',
      'masalah',
      'bukti_kutipan',
      'persona',
    ])

    const notNullColumns = config.columns
      .filter((c) => c.notNull)
      .map((c) => c.name)
    expect(notNullColumns).toEqual(columnNames)

    const saranIdColumn = config.columns.find((c) => c.name === 'saran_id')
    expect(saranIdColumn?.primary).toBe(true)

    const foreignKeys = config.foreignKeys.map((fk) => ({
      columns: fk.reference().columns.map((c) => c.name),
      foreignColumns: fk.reference().foreignColumns.map((c) => c.name),
      onDelete: fk.onDelete,
    }))
    expect(foreignKeys).toContainEqual({
      columns: ['saran_id'],
      foreignColumns: ['id'],
      onDelete: 'cascade',
    })
    expect(foreignKeys).toContainEqual({
      columns: ['article_id'],
      foreignColumns: ['id'],
      onDelete: 'cascade',
    })

    const indexNames = config.indexes.map((idx) => idx.config.name)
    expect(indexNames).toContain('generated_saran_article_id_idx')
    expect(
      config.foreignKeys.some((fk) =>
        fk
          .reference()
          .columns.some((c) => c.name === 'persona'),
      ),
    ).toBe(false)
  })

  it('defines personas table with a case-insensitive unique description index', () => {
    const config = getTableConfig(personas)
    expect(config.name).toBe('personas')

    expect(config.columns.map((c) => c.name)).toEqual([
      'id',
      'description',
      'created_at',
      'updated_at',
    ])
    expect(config.columns.find((c) => c.name === 'id')?.primary).toBe(true)
    expect(config.columns.find((c) => c.name === 'description')?.notNull).toBe(
      true,
    )
    expect(config.columns.find((c) => c.name === 'created_at')?.notNull).toBe(
      true,
    )
    expect(config.columns.find((c) => c.name === 'updated_at')?.notNull).toBe(
      true,
    )
    expect(config.foreignKeys).toHaveLength(0)

    const uniqueIndex = config.indexes.find(
      (idx) => idx.config.name === 'personas_description_lower_unique',
    )
    expect(uniqueIndex?.config.unique).toBe(true)
  })

  it('defines topic_runs table with run metadata, notebook identity, and created_at index', () => {
    const config = getTableConfig(topicRuns)
    expect(config.name).toBe('topic_runs')

    const columnNames = config.columns.map((c) => c.name)
    expect(columnNames).toEqual([
      'id',
      'created_at',
      'saran_count',
      'num_topics',
      'n_top_words',
      'llm_model',
      'hyperparameters',
      'notebook',
      'notebook_url',
    ])

    const createdAt = config.columns.find((c) => c.name === 'created_at')
    expect(createdAt?.notNull).toBe(true)
    expect(createdAt?.hasDefault).toBe(true)

    const notebook = config.columns.find((c) => c.name === 'notebook')
    expect(notebook?.notNull).toBe(true)
    expect(notebook?.default).toBe('')

    const notebookUrl = config.columns.find((c) => c.name === 'notebook_url')
    expect(notebookUrl?.notNull).toBe(true)
    expect(notebookUrl?.default).toBe('')

    const notNullColumns = config.columns
      .filter((c) => c.notNull)
      .map((c) => c.name)
    expect(notNullColumns).toEqual(columnNames)

    const indexNames = config.indexes.map((idx) => idx.config.name)
    expect(indexNames).toContain('topic_runs_created_at_idx')
  })

  it('defines topics table with method enum, cascade FK, unique topic key, and indexes', () => {
    const config = getTableConfig(topics)
    expect(config.name).toBe('topics')

    const columnNames = config.columns.map((c) => c.name)
    expect(columnNames).toEqual([
      'id',
      'run_id',
      'method',
      'topic_index',
      'label',
      'interpretation',
      'keywords',
      'coherence_score',
      'doc_count',
    ])

    expect(topicMethodEnum.enumValues).toEqual(['lda', 'lda_ga', 'full_llm'])

    const methodColumn = config.columns.find((c) => c.name === 'method')
    expect(methodColumn?.notNull).toBe(true)

    const keywordsColumn = config.columns.find((c) => c.name === 'keywords')
    expect(keywordsColumn?.notNull).toBe(true)
    expect(keywordsColumn?.columnType).toBe('PgArray')

    const coherenceColumn = config.columns.find(
      (c) => c.name === 'coherence_score',
    )
    expect(coherenceColumn?.notNull).toBe(false)

    const docCountColumn = config.columns.find((c) => c.name === 'doc_count')
    expect(docCountColumn?.notNull).toBe(false)

    expect(config.foreignKeys).toHaveLength(1)
    expect(config.foreignKeys[0]?.onDelete).toBe('cascade')
    expect(
      config.foreignKeys[0]?.reference().foreignColumns.map((c) => c.name),
    ).toEqual(['id'])

    const uniqueKeys = config.uniqueConstraints.map((u) =>
      u.columns.map((c) => c.name),
    )
    expect(uniqueKeys).toContainEqual(['run_id', 'method', 'topic_index'])

    const indexNames = config.indexes.map((idx) => idx.config.name)
    expect(indexNames).toContain('topics_run_id_idx')
    expect(indexNames).toContain('topics_method_idx')
  })

  it('defines sinta_authors table with sinta_id unique constraint and department index', () => {
    const config = getTableConfig(sintaAuthors)
    expect(config.name).toBe('sinta_authors')

    const columnNames = config.columns.map((c) => c.name)
    expect(columnNames).toEqual([
      'id',
      'name',
      'department',
      'sinta_id',
      'created_at',
      'updated_at',
    ])

    const notNullColumns = config.columns
      .filter((c) => c.notNull)
      .map((c) => c.name)
    expect(notNullColumns).toEqual([
      'id',
      'name',
      'department',
      'sinta_id',
      'created_at',
      'updated_at',
    ])

    const sintaIdColumn = config.columns.find((c) => c.name === 'sinta_id')
    expect(sintaIdColumn?.isUnique).toBe(true)

    const indexNames = config.indexes.map((idx) => idx.config.name)
    expect(indexNames).toContain('sinta_authors_department_idx')
  })

  it('defines sinta_imports table with status enum, row_count, and error tracking', () => {
    const config = getTableConfig(sintaImports)
    expect(config.name).toBe('sinta_imports')

    const columnNames = config.columns.map((c) => c.name)
    expect(columnNames).toEqual([
      'id',
      'imported_at',
      'row_count',
      'status',
      'error_message',
    ])

    expect(sintaImportStatusEnum.enumValues).toEqual(['success', 'error'])

    const statusColumn = config.columns.find((c) => c.name === 'status')
    expect(statusColumn?.notNull).toBe(true)

    const rowCountColumn = config.columns.find((c) => c.name === 'row_count')
    expect(rowCountColumn?.notNull).toBe(true)

    const errorMessageColumn = config.columns.find((c) => c.name === 'error_message')
    expect(errorMessageColumn?.notNull).toBe(false)

    const importedAtColumn = config.columns.find((c) => c.name === 'imported_at')
    expect(importedAtColumn?.notNull).toBe(true)
    expect(importedAtColumn?.hasDefault).toBe(true)
  })

  it('defines sinta_publications table with title translation columns and author FK', () => {
    const config = getTableConfig(sintaPublications)
    expect(config.name).toBe('sinta_publications')

    const columnNames = config.columns.map((c) => c.name)
    expect(columnNames).toEqual([
      'id',
      'author_id',
      'sinta_id',
      'author_name',
      'department',
      'source',
      'title',
      'title_indonesian',
      'title_english',
      'year',
      'venue',
      'cited',
      'quartile',
      'url',
      'meta',
      'page',
      'created_at',
      'updated_at',
    ])

    const titleIndonesian = config.columns.find((c) => c.name === 'title_indonesian')
    expect(titleIndonesian?.notNull).toBe(false)

    const titleEnglish = config.columns.find((c) => c.name === 'title_english')
    expect(titleEnglish?.notNull).toBe(false)

    expect(config.foreignKeys).toHaveLength(1)
    expect(config.foreignKeys[0]?.onDelete).toBe('cascade')

    const indexNames = config.indexes.map((idx) => idx.config.name)
    expect(indexNames).toContain('sinta_publications_author_id_idx')
  })

  it('defines similarity_runs table with the columns the page uses, title_language enum, RESTRICT FK to topic_runs, and indexes', () => {
    const config = getTableConfig(similarityRuns)
    expect(config.name).toBe('similarity_runs')

    const columnNames = config.columns.map((c) => c.name)
    expect(columnNames).toEqual([
      'id',
      'created_at',
      'notebook',
      'notebook_url',
      'topic_run_id',
      'method',
      'title_language',
      'k_top',
      'topic_priors',
    ])

    expect(titleLanguageEnum.enumValues).toEqual([
      'indonesian',
      'english',
      'original',
    ])
    expect(topicMethodEnum.enumValues).toEqual(['lda', 'lda_ga', 'full_llm'])

    const createdAt = config.columns.find((c) => c.name === 'created_at')
    expect(createdAt?.notNull).toBe(true)
    expect(createdAt?.hasDefault).toBe(true)

    const notNullColumns = config.columns
      .filter((c) => c.notNull)
      .map((c) => c.name)
    expect(notNullColumns).toEqual([
      'id',
      'created_at',
      'notebook',
      'notebook_url',
      'topic_run_id',
      'method',
      'title_language',
      'k_top',
      'topic_priors',
    ])

    const notebookUrl = config.columns.find((c) => c.name === 'notebook_url')
    expect(notebookUrl?.notNull).toBe(true)
    expect(notebookUrl?.default).toBe('')

    expect(config.foreignKeys).toHaveLength(1)
    expect(config.foreignKeys[0]?.onDelete).toBe('restrict')
    expect(
      config.foreignKeys[0]?.reference().foreignColumns.map((c) => c.name),
    ).toEqual(['id'])

    const indexNames = config.indexes.map((idx) => idx.config.name)
    expect(indexNames).toContain('similarity_runs_created_at_idx')
    expect(indexNames).toContain('similarity_runs_topic_run_id_idx')
  })

  it('defines similarity_run_rankings table with composite PK, unique author key, and FK delete actions', () => {
    const config = getTableConfig(similarityRunRankings)
    expect(config.name).toBe('similarity_run_rankings')

    const columnNames = config.columns.map((c) => c.name)
    expect(columnNames).toEqual([
      'run_id',
      'topic_id',
      'author_id',
      'rank',
      'shrunk_score',
    ])

    const notNullColumns = config.columns
      .filter((c) => c.notNull)
      .map((c) => c.name)
    expect(notNullColumns).toEqual(columnNames)

    const primaryKeyColumns = config.primaryKeys.map((pk) =>
      pk.columns.map((c) => c.name),
    )
    expect(primaryKeyColumns).toContainEqual(['run_id', 'topic_id', 'rank'])

    const uniqueKeys = config.uniqueConstraints.map((u) =>
      u.columns.map((c) => c.name),
    )
    expect(uniqueKeys).toContainEqual(['run_id', 'topic_id', 'author_id'])

    const foreignKeys = config.foreignKeys.map((fk) => ({
      columns: fk.reference().columns.map((c) => c.name),
      onDelete: fk.onDelete,
    }))
    expect(foreignKeys).toContainEqual({
      columns: ['run_id'],
      onDelete: 'cascade',
    })
    expect(foreignKeys).toContainEqual({
      columns: ['topic_id'],
      onDelete: 'restrict',
    })
    expect(foreignKeys).toContainEqual({
      columns: ['author_id'],
      onDelete: 'restrict',
    })
  })

  it('defines similarity_run_ranking_publications table with composite PK and cascading ranking FK', () => {
    const config = getTableConfig(similarityRunRankingPublications)
    expect(config.name).toBe('similarity_run_ranking_publications')

    const columnNames = config.columns.map((c) => c.name)
    expect(columnNames).toEqual([
      'run_id',
      'topic_id',
      'rank',
      'position',
      'publication_id',
      'similarity_score',
    ])

    const notNullColumns = config.columns
      .filter((c) => c.notNull)
      .map((c) => c.name)
    expect(notNullColumns).toEqual(columnNames)

    const primaryKeyColumns = config.primaryKeys.map((pk) =>
      pk.columns.map((c) => c.name),
    )
    expect(primaryKeyColumns).toContainEqual([
      'run_id',
      'topic_id',
      'rank',
      'position',
    ])

    const foreignKeys = config.foreignKeys.map((fk) => ({
      columns: fk.reference().columns.map((c) => c.name),
      foreignColumns: fk.reference().foreignColumns.map((c) => c.name),
      onDelete: fk.onDelete,
    }))
    expect(foreignKeys).toContainEqual({
      columns: ['run_id', 'topic_id', 'rank'],
      foreignColumns: ['run_id', 'topic_id', 'rank'],
      onDelete: 'cascade',
    })
    expect(foreignKeys).toContainEqual({
      columns: ['publication_id'],
      foreignColumns: ['id'],
      onDelete: 'restrict',
    })
  })
})
