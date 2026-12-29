import { GoogleGenAI, Type, type Schema } from '@google/genai'
import {
  and,
  asc,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  isNull,
  lte,
  notExists,
  or,
  sql,
  type SQL,
} from 'drizzle-orm'
import type { SelectedFields } from 'drizzle-orm/pg-core'
import {
  articles,
  feeds,
  generatedSaran,
  getDb,
  personas,
  saran,
  type Article,
  type SaranStatus,
} from '@/db'
import { scrapeArticleText } from '@/lib/article-scraper'
import { parseGmt8DateBoundary } from '@/lib/date-time'
import type { FetchLike } from '@/lib/feed-fetcher'
import { SARAN_PAGE_SIZE } from '@/lib/page-sizes'
import {
  isRateLimitError,
  isServiceUnavailableError,
} from '@/lib/rate-limit'
import type { ManualSaranRecord } from './manual-saran-core'
import { parsePageAndFeedId } from './query-helpers'

export type { ManualSaranRecord } from './manual-saran-core'

export { isRateLimitError, isServiceUnavailableError }

const EMPTY_PERSONA_CATALOG_MESSAGE =
  'No Personas are configured. Add at least one Persona on /personas before generating Saran.'

const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite'
const MIN_SARAN_PER_ARTICLE = 5
const MAX_SARAN_PER_ARTICLE = 10
const MAX_QUOTE_WORDS = 25
const SIMILARITY_THRESHOLD = 0.9

const PLAN_SEED = 42
const TEMPERATURE = 0.7
const TOKENS_PER_SARAN = 260
const MAX_OUTPUT_TOKENS = 3000

const SYSTEM_PROMPT = `Kamu adalah asisten pembuat dataset. Dari sebuah artikel berita, kamu menemukan permasalahan masyarakat yang disebutkan, lalu menulis sejumlah saran seolah-olah ditulis oleh orang-orang yang berbeda.

Kamu akan diberi: judul, tanggal, jumlah saran (N), daftar penulis (satu gaya penulis untuk tiap saran), dan teks artikel.

Aturan isi:
1. Hanya gunakan informasi yang ada di artikel. Jangan menambah fakta, angka, nama, atau lokasi.
2. Tulis tepat N saran, sesuai urutan penulis. Tiap saran berisi satu usulan tindakan yang konkret dan dapat dilakukan. Usahakan setiap saran punya sudut pandang atau tindakan yang berbeda (misalnya pemerintah, warga, atau lembaga terkait). Jika ide habis, boleh mengulang ide yang sama, tetapi dengan kata-kata dan gaya yang benar-benar berbeda.
3. Jika artikel memuat usulan atau permintaan warga atau tokoh, jadikan itu salah satu dasar saran.
4. "masalah": satu kalimat netral dan baku yang menjelaskan permasalahan yang ditanggapi saran itu. Beberapa saran boleh menanggapi masalah yang sama.
5. "bukti_kutipan": potongan persis dari artikel (salin apa adanya), maksimal 25 kata, yang mendukung masalah tersebut.
6. Jika artikel tidak memuat masalah masyarakat sama sekali (seremonial, olahraga, hiburan, rilis proyek tanpa masalah), kembalikan {"saran_list": []} berapa pun N-nya.

Aturan gaya untuk "saran":
- Tulis seperti orang biasa, tidak formal: 1 sampai 2 kalimat, boleh pakai kata sehari-hari (mis. "nggak", "aja", "sih", "deh", "banget") sesuai penulisnya.
- Tiap saran harus terdengar ditulis orang yang berbeda: panjang kalimat, pilihan kata, dan nada tidak boleh seragam. Jangan memulai beberapa saran dengan kata yang sama.
- Jangan menyebut profesi atau peran penulisnya di dalam saran. Jangan pakai emoji atau tagar.
- Tetap sopan (tidak kasar) dan netral terhadap pihak tertentu.

Contoh 1 (N = 3):
Penulis: 1. mahasiswa yang santai; 2. warga yang kesal dan tegas; 3. pegawai kantoran yang sopan tapi tidak kaku
Artikel: Warga Desa Oelbubuk, Kecamatan Mollo Tengah, TTS, mengeluh kesulitan air bersih sejak Agustus. Mereka harus berjalan 3 km ke sumber air. Kepala desa meminta pemerintah kabupaten membangun bak penampung dan jaringan pipa.
Output:
{"saran_list": [{"masalah": "Warga Desa Oelbubuk kesulitan memperoleh air bersih dan harus berjalan sekitar 3 km ke sumber air.", "saran": "Kayaknya pemda perlu bikin bak penampung sama jaringan pipa di Oelbubuk deh, kasihan warga harus jalan 3 km buat dapat air.", "bukti_kutipan": "harus berjalan 3 km ke sumber air"}, {"masalah": "Warga Desa Oelbubuk sudah mengeluhkan sulitnya air bersih sejak Agustus.", "saran": "Ini sudah dari Agustus, jadi pemerintah kabupaten jangan kelamaan lagi, segera pasang pipa air bersih ke Oelbubuk.", "bukti_kutipan": "kesulitan air bersih sejak Agustus"}, {"masalah": "Kepala desa meminta fasilitas air bersih bagi warga Desa Oelbubuk yang belum tersedia.", "saran": "Mungkin usulan kepala desa soal bak penampung dan jaringan pipa bisa segera dibahas di tingkat kabupaten, lalu dijadwalkan pembangunannya.", "bukti_kutipan": "meminta pemerintah kabupaten membangun bak penampung dan jaringan pipa"}]}

Contoh 2 (N = 2, artikel tanpa masalah):
Penulis: 1. ibu rumah tangga yang bicara apa adanya; 2. netizen yang menulis seperti komentar singkat
Artikel: Gubernur membuka festival tenun ikat tahunan yang dihadiri ribuan pengunjung.
Output:
{"saran_list": []}`

const SARAN_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    saran_list: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          masalah: { type: Type.STRING },
          saran: { type: Type.STRING },
          bukti_kutipan: { type: Type.STRING },
        },
        required: ['masalah', 'saran', 'bukti_kutipan'],
      },
    },
  },
  required: ['saran_list'],
}

interface RawSaranItem {
  masalah: string
  saran: string
  bukti_kutipan: string
}

interface RawSaranResponse {
  saran_list: RawSaranItem[]
}

interface ValidatedSaranInput {
  masalah: string
  saran: string
  buktiKutipan: string
  persona: string
}

export interface SaranItemDto {
  id: number
  articleId: number
  masalah: string
  saran: string
  buktiKutipan: string
  persona: string
  createdAt: Date
}

interface GenerateSaranInput {
  title: string
  date: string
  text: string
  n: number
  personas: string[]
}

export type GenerateSaranFn = (
  input: GenerateSaranInput,
) => Promise<RawSaranResponse>

export interface SaranRepository {
  listPersonas: () => Promise<string[]>
  findArticleForSaran: (articleId: number) => Promise<Article | null>
  listPendingArticleIds: () => Promise<number[]>
  saveCompletedSaran: (params: {
    articleId: number
    items: ValidatedSaranInput[]
    processedAt: Date
  }) => Promise<SaranItemDto[]>
  markArticleSaranStatus: (params: {
    articleId: number
    status: SaranStatus
    error: string | null
    processedAt: Date | null
  }) => Promise<void>
}

interface GenerateSaranDeps {
  repo: SaranRepository
  fetch?: FetchLike
  generateSaran?: GenerateSaranFn
  now?: () => Date
}

export interface GenerateArticleSaranResult {
  articleId: number
  status: SaranStatus
  saran: SaranItemDto[]
  error: string | null
  processedAt: Date | null
}

export class SaranValidationError extends Error {
  readonly status = 400

  constructor(message: string) {
    super(message)
    this.name = 'SaranValidationError'
  }
}

export class SaranNotFoundError extends Error {
  readonly status = 404

  constructor(articleId: number) {
    super(`Article ${articleId} was not found.`)
    this.name = 'SaranNotFoundError'
  }
}

export class SaranAlreadyProcessedError extends Error {
  readonly status = 409

  constructor(articleId: number, status: SaranStatus) {
    super(`Article ${articleId} has already been processed (${status}).`)
    this.name = 'SaranAlreadyProcessedError'
  }
}

export class SaranRateLimitError extends Error {
  readonly status = 429

  constructor(message = 'Gemini API rate limit (429 RESOURCE_EXHAUSTED) reached.') {
    super(message)
    this.name = 'SaranRateLimitError'
  }
}

export class SaranServiceUnavailableError extends Error {
  readonly status = 503

  constructor(
    message = 'Gemini API is temporarily unavailable (503 UNAVAILABLE).',
  ) {
    super(message)
    this.name = 'SaranServiceUnavailableError'
  }
}

function hashSeed(input: string): number {
  let h = 2166136261
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function createMulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Deterministically picks N (5..10, capped to catalog size) and N distinct
 * Indonesian personas from the supplied catalog keyed by `article.url`.
 */
export function planSaranForArticle(
  url: string,
  catalogPersonas: readonly string[],
): {
  n: number
  personas: string[]
} {
  const rng = createMulberry32(hashSeed(`${PLAN_SEED}|${url}`))
  const plannedN =
    MIN_SARAN_PER_ARTICLE +
    Math.floor(rng() * (MAX_SARAN_PER_ARTICLE - MIN_SARAN_PER_ARTICLE + 1))

  const pool = [...catalogPersonas]
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }

  const n = Math.min(plannedN, pool.length)
  return {
    n,
    personas: pool.slice(0, n),
  }
}

function normalizeSaranText(value: string | null | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim().toLowerCase()
}

/**
 * Verifies that `quote` is non-empty, <= 25 words, and a normalized substring of `articleText`.
 */
export function isQuoteVerified(quote: string, articleText: string): boolean {
  const normalizedQuote = normalizeSaranText(quote)
  if (!normalizedQuote) return false
  const words = normalizedQuote.split(' ')
  if (words.length > MAX_QUOTE_WORDS) return false
  return normalizeSaranText(articleText).includes(normalizedQuote)
}

function lcsLength(a: string, b: string): number {
  const m = a.length
  const n = b.length
  if (m === 0 || n === 0) return 0

  let prev = new Uint16Array(n + 1)
  let curr = new Uint16Array(n + 1)

  for (let i = 1; i <= m; i += 1) {
    const chA = a.charCodeAt(i - 1)
    for (let j = 1; j <= n; j += 1) {
      if (chA === b.charCodeAt(j - 1)) {
        curr[j] = prev[j - 1] + 1
      } else {
        curr[j] = prev[j] > curr[j - 1] ? prev[j] : curr[j - 1]
      }
    }
    ;[prev, curr] = [curr, prev]
    curr.fill(0)
  }

  return prev[n]
}

function sequenceSimilarity(a: string, b: string): number {
  const total = a.length + b.length
  if (total === 0) return 1
  return (2 * lcsLength(a, b)) / total
}

function validateRawSaranItem(
  item: RawSaranItem | null | undefined,
  articleText: string,
): { masalah: string; saran: string; buktiKutipan: string } | null {
  if (!item || typeof item !== 'object') return null

  const masalah = String(item.masalah ?? '').trim()
  const saranText = String(item.saran ?? '').trim()
  const kutipan = String(item.bukti_kutipan ?? '').trim()

  if (!masalah || !saranText) return null
  if (!isQuoteVerified(kutipan, articleText)) return null

  return { masalah, saran: saranText, buktiKutipan: kutipan }
}

function isDuplicateSaran(
  normalizedSaran: string,
  keptNormalized: string[],
): boolean {
  return keptNormalized.some(
    (existing) =>
      sequenceSimilarity(normalizedSaran, existing) > SIMILARITY_THRESHOLD,
  )
}

/**
 * Filters raw Gemini saran_list items using verbatim quote verification and > 0.9 deduplication.
 */
export function filterAndValidateSaran(params: {
  items: RawSaranItem[]
  articleText: string
  n: number
  personas: string[]
}): ValidatedSaranInput[] {
  const rows: ValidatedSaranInput[] = []
  const keptNormalized: string[] = []

  for (let idx = 0; idx < params.items.length; idx += 1) {
    if (rows.length >= params.n) break

    const candidate = validateRawSaranItem(params.items[idx], params.articleText)
    if (!candidate) continue

    const normalizedSaran = normalizeSaranText(candidate.saran)
    if (isDuplicateSaran(normalizedSaran, keptNormalized)) continue

    keptNormalized.push(normalizedSaran)
    rows.push({
      ...candidate,
      persona: params.personas[idx] ?? '',
    })
  }

  return rows
}

function createGeminiSaranGenerator(
  options: { apiKey?: string; model?: string } = {},
): GenerateSaranFn {
  return async ({ title, date, text, n, personas }) => {
    const apiKey = options.apiKey ?? process.env.GEMINI_API_KEY
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY environment variable is not set.')
    }

    const model =
      options.model ?? (process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL)

    const client = new GoogleGenAI({ apiKey })
    const penulis = personas.map((p, i) => `${i + 1}. ${p}`).join('\n')
    const userPrompt = [
      `Judul: ${title}`,
      `Tanggal: ${date}`,
      '',
      `Jumlah saran (N): ${n}`,
      `Penulis tiap saran:\n${penulis}`,
      '',
      `Artikel:\n${text}`,
    ].join('\n')

    const response = await client.models.generateContent({
      model,
      contents: userPrompt,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        temperature: TEMPERATURE,
        maxOutputTokens: Math.min(
          MAX_OUTPUT_TOKENS,
          TOKENS_PER_SARAN * n + 200,
        ),
        responseMimeType: 'application/json',
        responseSchema: SARAN_RESPONSE_SCHEMA,
      },
    })

    const rawText = response.text?.trim()
    if (!rawText) {
      throw new Error('Gemini returned an empty response.')
    }

    const parsed = JSON.parse(rawText) as Partial<RawSaranResponse>
    if (!Array.isArray(parsed.saran_list)) {
      throw new Error('Gemini response did not include saran_list array.')
    }

    return { saran_list: parsed.saran_list }
  }
}

export function createDrizzleSaranRepository(db = getDb()): SaranRepository {
  return {
    async listPersonas() {
      const rows = await db
        .select({ description: personas.description })
        .from(personas)
        .orderBy(asc(personas.id))
      return rows.map((row) => row.description)
    },

    async findArticleForSaran(articleId) {
      const [row] = await db
        .select()
        .from(articles)
        .where(eq(articles.id, articleId))
        .limit(1)
      return row ?? null
    },

    async listPendingArticleIds() {
      const rows = await db
        .select({ id: articles.id })
        .from(articles)
        .where(eq(articles.saranStatus, 'pending'))
        .orderBy(asc(articles.id))
      return rows.map((row) => row.id)
    },

    async saveCompletedSaran({ articleId, items, processedAt }) {
      // The AFTER DELETE trigger on generated_saran removes each parent Saran,
      // so this only clears the Article's Generated Saran and never Manual Saran.
      const clearGeneratedSaran = db
        .delete(generatedSaran)
        .where(eq(generatedSaran.articleId, articleId))
      const markArticleCompleted = db
        .update(articles)
        .set({
          saranStatus: 'completed',
          saranError: null,
          saranProcessedAt: processedAt,
        })
        .where(eq(articles.id, articleId))

      if (items.length === 0) {
        // neon-http has no interactive transactions; batch runs every write in
        // one server-side transaction.
        await db.batch([clearGeneratedSaran, markArticleCompleted])
        return []
      }

      // Reserve the parent ids up front so both inserts stay bulk statements:
      // db.batch cannot feed one statement's RETURNING rows into the next.
      const idRows = await db.execute(sql`
        SELECT nextval(pg_get_serial_sequence('saran', 'id')) AS id
        FROM generate_series(1, ${items.length})
      `)
      const ids = (idRows.rows as Array<{ id: number }>).map((row) =>
        Number(row.id),
      )

      await db.batch([
        clearGeneratedSaran,
        db.insert(saran).values(
          items.map((item, index) => ({
            id: ids[index]!,
            saran: item.saran,
            createdAt: processedAt,
          })),
        ),
        db.insert(generatedSaran).values(
          items.map((item, index) => ({
            saranId: ids[index]!,
            articleId,
            masalah: item.masalah,
            buktiKutipan: item.buktiKutipan,
            persona: item.persona,
          })),
        ),
        markArticleCompleted,
      ])

      return items.map((item, index) => ({
        id: ids[index]!,
        articleId,
        masalah: item.masalah,
        saran: item.saran,
        buktiKutipan: item.buktiKutipan,
        persona: item.persona,
        createdAt: processedAt,
      }))
    },

    async markArticleSaranStatus({ articleId, status, error, processedAt }) {
      await db
        .update(articles)
        .set({
          saranStatus: status,
          saranError: error,
          saranProcessedAt: processedAt,
        })
        .where(eq(articles.id, articleId))
    },
  }
}

function formatArticleDate(article: Article): string {
  const dt = article.publishedAt ?? article.collectedAt
  return dt.toISOString().slice(0, 10)
}

async function loadEligibleArticle(
  articleId: number,
  retry: boolean | undefined,
  repo: SaranRepository,
): Promise<Article> {
  if (!Number.isInteger(articleId) || articleId <= 0) {
    throw new SaranValidationError('Article id must be a positive integer.')
  }

  const article = await repo.findArticleForSaran(articleId)
  if (!article) {
    throw new SaranNotFoundError(articleId)
  }

  if (
    article.saranStatus === 'completed' ||
    article.saranStatus === 'no_problem'
  ) {
    throw new SaranAlreadyProcessedError(article.id, article.saranStatus)
  }

  if (article.saranStatus === 'error' && !retry) {
    throw new SaranValidationError(
      `Article ${article.id} failed previously; pass retry=true to reprocess.`,
    )
  }

  return article
}

async function extractArticleTextOrFail(
  article: Article,
  deps: GenerateSaranDeps,
  now: () => Date,
): Promise<string> {
  const articleText = await scrapeArticleText(
    { url: article.url, contentText: article.contentText },
    { fetch: deps.fetch },
  )

  if (!articleText) {
    const errorMessage = 'Article has no extractable text content.'
    await deps.repo.markArticleSaranStatus({
      articleId: article.id,
      status: 'error',
      error: errorMessage,
      processedAt: now(),
    })
    throw new SaranValidationError(errorMessage)
  }

  return articleText
}

async function handleSaranGenerationError(
  article: Article,
  error: unknown,
  repo: SaranRepository,
  now: () => Date,
): Promise<never> {
  if (isRateLimitError(error)) {
    const msg =
      error instanceof Error
        ? error.message
        : 'Gemini API rate limit (429 RESOURCE_EXHAUSTED) reached.'
    throw new SaranRateLimitError(msg)
  }

  if (isServiceUnavailableError(error)) {
    if (article.saranStatus !== 'pending') {
      await repo.markArticleSaranStatus({
        articleId: article.id,
        status: 'pending',
        error: null,
        processedAt: null,
      })
    }
    const msg =
      error instanceof Error
        ? error.message
        : 'Gemini API is temporarily unavailable (503 UNAVAILABLE).'
    throw new SaranServiceUnavailableError(msg)
  }

  const errorMessage =
    error instanceof Error && error.message.trim()
      ? error.message
      : 'Failed to generate Saran.'
  await repo.markArticleSaranStatus({
    articleId: article.id,
    status: 'error',
    error: errorMessage,
    processedAt: now(),
  })
  throw error
}

function assertNonEmptyPersonaCatalog(
  catalogPersonas: readonly string[],
): void {
  if (catalogPersonas.length === 0) {
    throw new SaranValidationError(EMPTY_PERSONA_CATALOG_MESSAGE)
  }
}

async function invokeSaranGenerator(
  article: Article,
  articleText: string,
  catalogPersonas: readonly string[],
  deps: GenerateSaranDeps,
  now: () => Date,
): Promise<{
  rawResponse: RawSaranResponse
  n: number
  personas: string[]
}> {
  assertNonEmptyPersonaCatalog(catalogPersonas)

  const generateSaran = deps.generateSaran ?? createGeminiSaranGenerator()
  const seedKey = article.url ?? `article:${article.id}`
  const { n, personas: selectedPersonas } = planSaranForArticle(
    seedKey,
    catalogPersonas,
  )

  try {
    const rawResponse = await generateSaran({
      title: article.title,
      date: formatArticleDate(article),
      text: articleText,
      n,
      personas: selectedPersonas,
    })
    return { rawResponse, n, personas: selectedPersonas }
  } catch (error) {
    return handleSaranGenerationError(article, error, deps.repo, now)
  }
}

async function persistValidatedSaran(
  article: Article,
  articleText: string,
  generation: { rawResponse: RawSaranResponse; n: number; personas: string[] },
  repo: SaranRepository,
  now: () => Date,
): Promise<GenerateArticleSaranResult> {
  const rawList = generation.rawResponse.saran_list ?? []
  const validated =
    rawList.length === 0
      ? []
      : filterAndValidateSaran({
          items: rawList,
          articleText,
          n: generation.n,
          personas: generation.personas,
        })

  const processedAt = now()
  if (validated.length === 0) {
    await repo.markArticleSaranStatus({
      articleId: article.id,
      status: 'no_problem',
      error: null,
      processedAt,
    })
    return {
      articleId: article.id,
      status: 'no_problem',
      saran: [],
      error: null,
      processedAt,
    }
  }

  const saved = await repo.saveCompletedSaran({
    articleId: article.id,
    items: validated,
    processedAt,
  })

  return {
    articleId: article.id,
    status: 'completed',
    saran: saved,
    error: null,
    processedAt,
  }
}

/**
 * Generates, verifies, and persists Saran for a single unprocessed (or retried error) Article.
 */
export async function generateSaranForArticle(
  input: { articleId: number; retry?: boolean },
  deps: GenerateSaranDeps,
): Promise<GenerateArticleSaranResult> {
  const now = deps.now ?? (() => new Date())
  const article = await loadEligibleArticle(
    input.articleId,
    input.retry,
    deps.repo,
  )
  // Fail fast before scraping so an empty catalog never marks the Article errored.
  const catalogPersonas = await deps.repo.listPersonas()
  assertNonEmptyPersonaCatalog(catalogPersonas)
  const articleText = await extractArticleTextOrFail(article, deps, now)
  const generation = await invokeSaranGenerator(
    article,
    articleText,
    catalogPersonas,
    deps,
    now,
  )
  return persistValidatedSaran(article, articleText, generation, deps.repo, now)
}

export type SaranSortDirection = 'asc' | 'desc'

export type SaranScope = 'generated' | 'manual'

export interface ListSaranInput {
  scope?: SaranScope | null
  query?: string | null
  feedId?: number | null
  persona?: string | null
  from?: Date | string | null
  to?: Date | string | null
  sortOrder?: SaranSortDirection | null
  page?: number | null
}

export interface SaranListItem {
  id: number
  articleId: number
  articleTitle: string
  articleUrl: string | null
  feedId: number
  feedTitle: string
  persona: string
  masalah: string
  saran: string
  buktiKutipan: string
  createdAt: Date
}

interface SaranListPage {
  totalCount: number
  page: number
  pageSize: number
  totalPages: number
}

export interface GeneratedSaranListResult extends SaranListPage {
  scope: 'generated'
  items: SaranListItem[]
}

export interface ManualSaranListResult extends SaranListPage {
  scope: 'manual'
  items: ManualSaranRecord[]
}

export type ListSaranResult =
  | GeneratedSaranListResult
  | ManualSaranListResult

export interface GeneratedSaranListQuery {
  scope: 'generated'
  query?: string
  feedId?: number
  persona?: string
  from?: Date
  to?: Date
  sortOrder: SaranSortDirection
  limit: number
  offset: number
}

export interface ManualSaranListQuery {
  scope: 'manual'
  query?: string
  from?: Date
  to?: Date
  sortOrder: SaranSortDirection
  limit: number
  offset: number
}

export type SaranListQuery = GeneratedSaranListQuery | ManualSaranListQuery

export interface SaranListRepository {
  listSaran: (query: GeneratedSaranListQuery) => Promise<{
    items: SaranListItem[]
    totalCount: number
  }>
  listManualSaran: (query: ManualSaranListQuery) => Promise<{
    items: ManualSaranRecord[]
    totalCount: number
  }>
  listPersonas: () => Promise<string[]>
}

interface SaranListDeps {
  repo: SaranListRepository
}

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`)
}

export function buildSaranWhereClause(
  query: Pick<
    GeneratedSaranListQuery,
    'query' | 'feedId' | 'persona' | 'from' | 'to'
  >,
): SQL | undefined {
  const conditions: SQL[] = []

  if (query.feedId !== undefined) {
    conditions.push(eq(articles.feedId, query.feedId))
  }

  if (query.persona !== undefined) {
    conditions.push(eq(generatedSaran.persona, query.persona))
  }

  if (query.query !== undefined) {
    const pattern = `%${escapeLikePattern(query.query)}%`
    const searchCondition = or(
      ilike(generatedSaran.masalah, pattern),
      ilike(saran.saran, pattern),
      ilike(generatedSaran.buktiKutipan, pattern),
    )
    if (searchCondition) {
      conditions.push(searchCondition)
    }
  }

  if (query.from !== undefined) {
    conditions.push(gte(saran.createdAt, query.from))
  }

  if (query.to !== undefined) {
    conditions.push(lte(saran.createdAt, query.to))
  }

  return conditions.length > 0 ? and(...conditions) : undefined
}

export function buildManualSaranWhereClause(
  query: Pick<ManualSaranListQuery, 'query' | 'from' | 'to'>,
): SQL | undefined {
  const conditions: SQL[] = [isNull(generatedSaran.saranId)]

  if (query.query !== undefined) {
    conditions.push(ilike(saran.saran, `%${escapeLikePattern(query.query)}%`))
  }

  if (query.from !== undefined) {
    conditions.push(gte(saran.createdAt, query.from))
  }

  if (query.to !== undefined) {
    conditions.push(lte(saran.createdAt, query.to))
  }

  return and(...conditions)
}

export function buildSaranOrderBy(sortOrder: SaranSortDirection) {
  return sortOrder === 'asc'
    ? [asc(saran.createdAt), asc(saran.id)]
    : [desc(saran.createdAt), desc(saran.id)]
}

export function createDrizzleSaranListRepository(
  db = getDb(),
): SaranListRepository {
  const querySaranWithFeed = (
    selection: SelectedFields,
    whereClause: SQL | undefined,
  ) =>
    db
      .select(selection)
      .from(saran)
      .innerJoin(generatedSaran, eq(saran.id, generatedSaran.saranId))
      .innerJoin(articles, eq(generatedSaran.articleId, articles.id))
      .innerJoin(feeds, eq(articles.feedId, feeds.id))
      .where(whereClause)

  const queryManualSaran = (
    selection: SelectedFields,
    whereClause: SQL | undefined,
  ) =>
    db
      .select(selection)
      .from(saran)
      .leftJoin(generatedSaran, eq(saran.id, generatedSaran.saranId))
      .where(whereClause)

  return {
    async listSaran(query) {
      const whereClause = buildSaranWhereClause(query)
      const orderByClauses = buildSaranOrderBy(query.sortOrder)
      const [items, countRows] = await Promise.all([
        querySaranWithFeed(
          {
            id: saran.id,
            articleId: generatedSaran.articleId,
            articleTitle: articles.title,
            articleUrl: articles.url,
            feedId: feeds.id,
            feedTitle: feeds.title,
            persona: generatedSaran.persona,
            masalah: generatedSaran.masalah,
            saran: saran.saran,
            buktiKutipan: generatedSaran.buktiKutipan,
            createdAt: saran.createdAt,
          },
          whereClause,
        )
          .orderBy(...orderByClauses)
          .limit(query.limit)
          .offset(query.offset),
        querySaranWithFeed(
          { count: sql<number>`count(*)::int` },
          whereClause,
        ),
      ])

      return {
        items: items as unknown as SaranListItem[],
        totalCount: Number(countRows[0]?.count ?? 0),
      }
    },

    async listManualSaran(query) {
      const whereClause = buildManualSaranWhereClause(query)
      const orderByClauses = buildSaranOrderBy(query.sortOrder)
      const [items, countRows] = await Promise.all([
        queryManualSaran(
          {
            id: saran.id,
            saran: saran.saran,
            createdAt: saran.createdAt,
          },
          whereClause,
        )
          .orderBy(...orderByClauses)
          .limit(query.limit)
          .offset(query.offset),
        queryManualSaran({ count: sql<number>`count(*)::int` }, whereClause),
      ])

      return {
        items: items as unknown as ManualSaranRecord[],
        totalCount: Number(countRows[0]?.count ?? 0),
      }
    },

    async listPersonas() {
      const rows = await db
        .selectDistinct({ persona: generatedSaran.persona })
        .from(generatedSaran)
        .orderBy(asc(generatedSaran.persona))
      return rows
        .map((row) => row.persona.trim())
        .filter((persona) => persona.length > 0)
    },
  }
}

/**
 * Returns distinct non-empty Persona values present in the Saran table.
 */
export async function listSaranPersonas(
  deps: SaranListDeps,
): Promise<string[]> {
  return deps.repo.listPersonas()
}

function parseSaranDateBoundary(
  value: Date | string | null | undefined,
  bound: 'from' | 'to',
  label: string,
): Date | undefined {
  try {
    return parseGmt8DateBoundary(value, bound)
  } catch {
    throw new SaranValidationError(`${label} must be a valid date.`)
  }
}

function normalizeOptionalString(
  value: string | null | undefined,
): string | undefined {
  const trimmed = value?.trim()
  return trimmed && trimmed.length > 0 ? trimmed : undefined
}

function parseSaranDateRange(
  fromInput: Date | string | null | undefined,
  toInput: Date | string | null | undefined,
): { from?: Date; to?: Date } {
  const from = parseSaranDateBoundary(fromInput, 'from', 'From date')
  const to = parseSaranDateBoundary(toInput, 'to', 'To date')
  if (from && to && from.getTime() > to.getTime()) {
    throw new SaranValidationError('From date must be on or before To date.')
  }
  return { from, to }
}

function normalizeSaranSortOrder(
  sortOrder: SaranSortDirection | null | undefined,
): SaranSortDirection {
  const resolved = sortOrder ?? 'desc'
  if (resolved !== 'asc' && resolved !== 'desc') {
    throw new SaranValidationError('sortOrder must be "asc" or "desc".')
  }
  return resolved
}

function normalizeSaranScope(
  scope: SaranScope | null | undefined,
): SaranScope {
  const resolved = scope ?? 'generated'
  if (resolved !== 'generated' && resolved !== 'manual') {
    throw new SaranValidationError('scope must be "generated" or "manual".')
  }
  return resolved
}

/**
 * Validates and normalizes Saran list filter parameters for the requested scope.
 * The manual scope supports only keyword and date-range filters.
 */
export function normalizeSaranListQuery(
  input: ListSaranInput = {},
): SaranListQuery {
  const { page, feedId } = parsePageAndFeedId(
    input,
    (message) => new SaranValidationError(message),
  )
  const { from, to } = parseSaranDateRange(input.from, input.to)
  const scope = normalizeSaranScope(input.scope)
  const common = {
    query: normalizeOptionalString(input.query),
    from,
    to,
    sortOrder: normalizeSaranSortOrder(input.sortOrder),
    limit: SARAN_PAGE_SIZE,
    offset: (page - 1) * SARAN_PAGE_SIZE,
  }

  if (scope === 'manual') {
    return { scope, ...common }
  }

  return {
    scope,
    ...common,
    feedId,
    persona: normalizeOptionalString(input.persona),
  }
}

function toSaranListPage(totalCount: number, page: number): SaranListPage {
  return {
    totalCount,
    page,
    pageSize: SARAN_PAGE_SIZE,
    totalPages: Math.ceil(totalCount / SARAN_PAGE_SIZE),
  }
}

/**
 * Returns one paginated scope of Saran ordered newest-first. Generated mode
 * keeps Feed, Persona, and Article metadata; manual mode returns plain text and
 * creation time.
 */
export async function listSaran(
  input: ListSaranInput = {},
  deps: SaranListDeps,
): Promise<ListSaranResult> {
  const normalized = normalizeSaranListQuery(input)
  const page = input.page ?? 1

  if (normalized.scope === 'manual') {
    const { items, totalCount } = await deps.repo.listManualSaran(normalized)
    return {
      scope: 'manual',
      items,
      ...toSaranListPage(totalCount, page),
    }
  }

  const { items, totalCount } = await deps.repo.listSaran(normalized)
  return {
    scope: 'generated',
    items,
    ...toSaranListPage(totalCount, page),
  }
}

const MAX_DELETE_SARAN_IDS = 100

export interface SaranDeleteRepository {
  deleteManualSaran: (ids: number[]) => Promise<number[]>
}

interface SaranDeleteDeps {
  repo: SaranDeleteRepository
}

export interface SaranDeleteResult {
  deletedIds: number[]
  missingIds: number[]
}

/**
 * Validates a delete payload as a non-empty array of unique positive integer ids
 * with at most `MAX_DELETE_SARAN_IDS` entries.
 */
export function validateSaranDeleteIds(ids: unknown): number[] {
  if (!Array.isArray(ids) || ids.length === 0) {
    throw new SaranValidationError('At least one Saran id is required.')
  }
  if (ids.length > MAX_DELETE_SARAN_IDS) {
    throw new SaranValidationError(
      `At most ${MAX_DELETE_SARAN_IDS} Saran ids can be deleted at once.`,
    )
  }

  const unique = new Set<number>()
  for (const id of ids as unknown[]) {
    if (typeof id !== 'number' || !Number.isInteger(id) || id <= 0) {
      throw new SaranValidationError('Saran ids must be positive integers.')
    }
    if (unique.has(id)) {
      throw new SaranValidationError('Saran ids must be unique.')
    }
    unique.add(id)
  }

  return [...unique]
}

/**
 * Deletes every Saran id that is still Manual Saran. The manual-only guard
 * lives in the DELETE statement itself, so Generated Saran can never be
 * removed even if their ids are submitted directly. Ids that were already gone
 * or belonged to Generated Saran are reported as missing instead of failing.
 */
export function createDrizzleSaranDeleteRepository(
  db = getDb(),
): SaranDeleteRepository {
  return {
    async deleteManualSaran(ids) {
      if (ids.length === 0) return []

      const deleted = await db
        .delete(saran)
        .where(
          and(
            inArray(saran.id, ids),
            notExists(
              db
                .select({ saranId: generatedSaran.saranId })
                .from(generatedSaran)
                .where(eq(generatedSaran.saranId, saran.id)),
            ),
          ),
        )
        .returning({ id: saran.id })
      return deleted.map((row) => row.id)
    },
  }
}

/**
 * Permanently deletes one or many Manual Saran in a single repo call,
 * rejecting malformed id lists with a validation error.
 */
export async function deleteManualSaran(
  ids: number[],
  deps: SaranDeleteDeps,
): Promise<SaranDeleteResult> {
  const validIds = validateSaranDeleteIds(ids)
  const deletedIds = await deps.repo.deleteManualSaran(validIds)
  const deleted = new Set(deletedIds)

  return {
    deletedIds: validIds.filter((id) => deleted.has(id)),
    missingIds: validIds.filter((id) => !deleted.has(id)),
  }
}
