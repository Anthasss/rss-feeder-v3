import { describe, expect, it, vi } from 'vitest'
import {
  articles,
  generatedSaran,
  saran,
  type Article,
  type Saran,
  type SaranStatus,
} from '@/db/schema'
import { SARAN_PAGE_SIZE } from '@/lib/page-sizes'
import {
  SaranAlreadyProcessedError,
  SaranNotFoundError,
  SaranRateLimitError,
  SaranServiceUnavailableError,
  SaranValidationError,
  createDrizzleSaranRepository,
  deleteManualSaran,
  filterAndValidateSaran,
  generateSaranForArticle,
  isQuoteVerified,
  listSaran,
  listSaranPersonas,
  planSaranForArticle,
  type GenerateSaranFn,
  type GeneratedSaranListQuery,
  type ManualSaranRecord,
  type SaranDeleteRepository,
  type SaranItemDto,
  type SaranListItem,
  type SaranListRepository,
  type SaranRepository,
} from './saran-core'

const TEST_PERSONAS = [
  'mahasiswa santai',
  'ibu rumah tangga',
  'pedagang kecil',
  'anak muda gaul',
  'pegawai kantoran',
  'guru tenang',
  'warga tegas',
  'relawan komunitas',
  'pensiunan santun',
  'pengemudi ojol',
  'netizen singkat',
  'petani sederhana',
  'mahasiswa pascasarjana',
  'orang tua murid',
]

function makeArticle(overrides: Partial<Article> = {}): Article {
  return {
    id: 1,
    feedId: 1,
    externalId: 'ext-1',
    title: 'Warga Oelbubuk Kesulitan Air Bersih',
    url: 'https://news.example.com/oelbubuk-air-bersih',
    author: 'Reporter Daerah',
    contentHtml: '<p>Ringkasan berita.</p>',
    contentText:
      'Warga Desa Oelbubuk di Kecamatan Mollo Tengah mengeluhkan sulitnya akses air bersih sejak bulan Agustus. Mereka harus berjalan 3 km ke sumber air terdekat setiap pagi. Kepala desa meminta pemerintah kabupaten membangun bak penampung dan jaringan pipa.',
    publishedAt: new Date('2026-11-15T08:00:00.000Z'),
    collectedAt: new Date('2026-11-15T09:00:00.000Z'),
    saranStatus: 'pending',
    saranError: null,
    saranProcessedAt: null,
    ...overrides,
  }
}

function createInMemorySaranRepo(
  initialArticles: Article[] = [],
  initialPersonas: string[] = TEST_PERSONAS,
): {
  repo: SaranRepository
  articles: Map<number, Article>
  personas: string[]
  saranRows: SaranItemDto[]
  manualSaran: Saran[]
} {
  const articles = new Map(initialArticles.map((a) => [a.id, { ...a }]))
  const personas = [...initialPersonas]
  const saranRows: SaranItemDto[] = []
  const manualSaran: Saran[] = []
  let nextSaranId = 1

  const repo: SaranRepository = {
    async listPersonas() {
      return [...personas]
    },
    async findArticleForSaran(articleId) {
      return articles.get(articleId) ?? null
    },
    async listPendingArticleIds() {
      return Array.from(articles.values())
        .filter((a) => a.saranStatus === 'pending')
        .sort((a, b) => a.id - b.id)
        .map((a) => a.id)
    },
    async saveCompletedSaran({ articleId, items, processedAt }) {
      const article = articles.get(articleId)
      if (!article) throw new Error('Article missing')
      for (let i = saranRows.length - 1; i >= 0; i -= 1) {
        if (saranRows[i]?.articleId === articleId) {
          saranRows.splice(i, 1)
        }
      }
      const inserted: SaranItemDto[] = items.map((item) => ({
        id: nextSaranId++,
        articleId,
        masalah: item.masalah,
        saran: item.saran,
        buktiKutipan: item.buktiKutipan,
        persona: item.persona,
        createdAt: processedAt,
      }))
      saranRows.push(...inserted)
      article.saranStatus = 'completed'
      article.saranError = null
      article.saranProcessedAt = processedAt
      return inserted
    },
    async markArticleSaranStatus({
      articleId,
      status,
      error,
      processedAt,
    }: {
      articleId: number
      status: SaranStatus
      error: string | null
      processedAt: Date | null
    }) {
      const article = articles.get(articleId)
      if (!article) throw new Error('Article missing')
      article.saranStatus = status
      article.saranError = error
      article.saranProcessedAt = processedAt
    },
  }

  return { repo, articles, personas, saranRows, manualSaran }
}

describe('planSaranForArticle', () => {
  it('deterministically selects 5..10 distinct Indonesian personas from the supplied catalog seeded by article.url', () => {
    const url = 'https://news.example.com/jalan-rusak-123'
    const first = planSaranForArticle(url, TEST_PERSONAS)
    const second = planSaranForArticle(url, TEST_PERSONAS)

    expect(first).toEqual(second)
    expect(first.n).toBeGreaterThanOrEqual(5)
    expect(first.n).toBeLessThanOrEqual(10)
    expect(first.personas).toHaveLength(first.n)
    expect(new Set(first.personas).size).toBe(first.n)
    for (const p of first.personas) {
      expect(TEST_PERSONAS).toContain(p)
    }
  })

  it('keeps n within 5..10 for a 20-persona catalog and can draw from the appended styles', () => {
    const addedPersonas = [
      'perantau yang baru pulang ke kampung, bicara blak-blakan dan penuh harap',
      'tokoh masyarakat yang menasihati dengan lembut dan mengutamakan musyawarah',
      'tenaga kesehatan yang bicara tenang, praktis, dan mengutamakan keselamatan warga',
      'pengusaha kecil yang memikirkan biaya dan kelangsungan usaha, bahasa lugas',
      'siswa SMA yang menulis polos dengan kalimat singkat dan rasa penasaran',
      'warga lama yang sudah puluhan tahun tinggal di situ, bicara pelan dan penuh ingatan',
    ]
    const catalog = [...TEST_PERSONAS, ...addedPersonas]
    const picked = new Set<string>()

    for (let i = 1; i <= 30; i += 1) {
      const plan = planSaranForArticle(
        `https://news.example.com/artikel-${i}`,
        catalog,
      )
      expect(plan.n).toBeGreaterThanOrEqual(5)
      expect(plan.n).toBeLessThanOrEqual(10)
      expect(plan.personas).toHaveLength(plan.n)
      expect(new Set(plan.personas).size).toBe(plan.n)
      for (const p of plan.personas) {
        expect(catalog).toContain(p)
        picked.add(p)
      }
    }

    for (const p of addedPersonas) {
      expect(picked).toContain(p)
    }
  })

  it('caps n to the supplied catalog size without repeating or mutating the catalog', () => {
    const smallCatalog = ['persona satu', 'persona dua']
    const snapshot = [...smallCatalog]
    const url = 'https://news.example.com/jalan-rusak-123'

    const plan = planSaranForArticle(url, smallCatalog)

    expect(smallCatalog).toEqual(snapshot)
    expect(plan.n).toBeGreaterThanOrEqual(1)
    expect(plan.n).toBeLessThanOrEqual(smallCatalog.length)
    expect(plan.personas).toHaveLength(plan.n)
    expect(new Set(plan.personas).size).toBe(plan.n)
    for (const p of plan.personas) {
      expect(smallCatalog).toContain(p)
    }
  })
})

describe('isQuoteVerified & filterAndValidateSaran', () => {
  const articleText =
    'Warga Desa Oelbubuk mengeluhkan sulitnya air bersih sejak Agustus. Mereka harus berjalan 3 km ke sumber air terdekat.'

  it('verifies verbatim quotes (<= 25 words, normalized substring match)', () => {
    expect(
      isQuoteVerified('  harus berjalan   3 km ke sumber air ', articleText),
    ).toBe(true)
    expect(isQuoteVerified('kutipan yang tidak ada di artikel', articleText)).toBe(
      false,
    )
    const twentySixWords = Array.from({ length: 26 }, (_, i) => `kata${i}`).join(
      ' ',
    )
    expect(isQuoteVerified(twentySixWords, twentySixWords)).toBe(false)
  })

  it('drops unverified quotes and near-duplicate saran (> 0.9 similarity)', () => {
    const personas = [
      TEST_PERSONAS[0],
      TEST_PERSONAS[1],
      TEST_PERSONAS[2],
      TEST_PERSONAS[3],
    ]
    const filtered = filterAndValidateSaran({
      items: [
        {
          masalah: 'Warga kekurangan air bersih.',
          saran: 'Pemda perlu segera membangun jaringan pipa air bersih ke desa.',
          bukti_kutipan: 'sulitnya air bersih sejak Agustus',
        },
        {
          masalah: 'Warga kekurangan air bersih.',
          saran: 'Pemda perlu segera membangun jaringan pipa air bersih di desa.',
          bukti_kutipan: 'sulitnya air bersih sejak Agustus',
        },
        {
          masalah: 'Halusinasi masalah.',
          saran: 'Saran yang mengutip kalimat palsu.',
          bukti_kutipan: 'kalimat ini tidak pernah ada',
        },
        {
          masalah: 'Warga berjalan jauh.',
          saran: 'Sediakan tangki air sementara di titik kumpul warga.',
          bukti_kutipan: 'berjalan 3 km ke sumber air',
        },
      ],
      articleText,
      n: 4,
      personas,
    })

    expect(filtered).toHaveLength(2)
    expect(filtered[0]).toMatchObject({
      persona: personas[0],
      buktiKutipan: 'sulitnya air bersih sejak Agustus',
    })
    expect(filtered[1]).toMatchObject({
      persona: personas[3],
      buktiKutipan: 'berjalan 3 km ke sumber air',
    })
  })
})

describe('generateSaranForArticle', () => {
  it('scrapes article.url, validates quotes, saves Saran, and marks Article completed', async () => {
    const article = makeArticle({ id: 10, contentText: 'Short fallback' })
    const { repo, articles } = createInMemorySaranRepo([article])

    const scrapedBody =
      'Warga Desa Oelbubuk di Kecamatan Mollo Tengah mengeluhkan sulitnya air bersih sejak bulan Agustus lalu. Mereka harus berjalan 3 km ke sumber air terdekat setiap pagi. Kepala desa meminta pemerintah kabupaten membangun bak penampung dan jaringan pipa segera.'
    const fetchMock = vi.fn(
      async () =>
        new Response(
          `<html><body><article><p>${scrapedBody}</p></article></body></html>`,
          { status: 200 },
        ),
    )

    const generateSaran: GenerateSaranFn = vi.fn(async ({ text, n }) => {
      expect(text).toContain('Warga Desa Oelbubuk')
      expect(n).toBeGreaterThanOrEqual(1)
      return {
        saran_list: [
          {
            masalah: 'Warga Desa Oelbubuk kesulitan mendapatkan air bersih.',
            saran: 'Pemerintah kabupaten sebaiknya membangun bak penampung dan pipa air bersih.',
            bukti_kutipan: 'sulitnya air bersih sejak bulan Agustus',
          },
        ],
      }
    })

    const result = await generateSaranForArticle(
      { articleId: 10 },
      { repo, fetch: fetchMock, generateSaran, now: () => new Date('2026-12-01T00:00:00Z') },
    )

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(generateSaran).toHaveBeenCalledTimes(1)
    expect(result.status).toBe('completed')
    expect(result.saran).toHaveLength(1)
    expect(articles.get(10)?.saranStatus).toBe('completed')
    expect(articles.get(10)?.saranError).toBeNull()
  })

  it('marks Article no_problem when Gemini returns empty saran_list or all quotes fail verification', async () => {
    const article = makeArticle({ id: 11, url: null })
    const { repo, articles } = createInMemorySaranRepo([article])

    const generateSaran: GenerateSaranFn = vi.fn(async () => ({
      saran_list: [],
    }))

    const result = await generateSaranForArticle(
      { articleId: 11 },
      { repo, generateSaran },
    )

    expect(result.status).toBe('no_problem')
    expect(result.saran).toEqual([])
    expect(articles.get(11)?.saranStatus).toBe('no_problem')
  })

  it('rejects already-processed Articles (completed or no_problem) without calling fetch or Gemini', async () => {
    const completed = makeArticle({ id: 20, saranStatus: 'completed' })
    const noProblem = makeArticle({ id: 21, saranStatus: 'no_problem' })
    const { repo } = createInMemorySaranRepo([completed, noProblem])
    const fetchMock = vi.fn()
    const generateSaran = vi.fn()

    await expect(
      generateSaranForArticle(
        { articleId: 20, retry: true },
        { repo, fetch: fetchMock, generateSaran },
      ),
    ).rejects.toThrow(SaranAlreadyProcessedError)

    await expect(
      generateSaranForArticle(
        { articleId: 21 },
        { repo, fetch: fetchMock, generateSaran },
      ),
    ).rejects.toThrow(SaranAlreadyProcessedError)

    expect(fetchMock).not.toHaveBeenCalled()
    expect(generateSaran).not.toHaveBeenCalled()
  })

  it('requires retry=true for error Articles and allows retrying them', async () => {
    const errored = makeArticle({
      id: 30,
      url: null,
      saranStatus: 'error',
      saranError: 'Previous timeout',
    })
    const { repo, articles } = createInMemorySaranRepo([errored])

    const generateSaran: GenerateSaranFn = vi.fn(async () => ({
      saran_list: [
        {
          masalah: 'Warga kesulitan air bersih.',
          saran: 'Segera bangun jaringan pipa air bersih.',
          bukti_kutipan: 'sulitnya akses air bersih sejak bulan Agustus',
        },
      ],
    }))

    await expect(
      generateSaranForArticle({ articleId: 30 }, { repo, generateSaran }),
    ).rejects.toThrow(SaranValidationError)
    expect(generateSaran).not.toHaveBeenCalled()

    const retried = await generateSaranForArticle(
      { articleId: 30, retry: true },
      { repo, generateSaran },
    )
    expect(retried.status).toBe('completed')
    expect(articles.get(30)?.saranStatus).toBe('completed')
    expect(articles.get(30)?.saranError).toBeNull()
  })

  it('records error status on non-429 failures and propagates 429 cleanly while leaving Article pending', async () => {
    const errArticle = makeArticle({ id: 40, url: null })
    const rateLimitedArticle = makeArticle({ id: 41, url: null })
    const { repo, articles } = createInMemorySaranRepo([
      errArticle,
      rateLimitedArticle,
    ])

    await expect(
      generateSaranForArticle(
        { articleId: 40 },
        {
          repo,
          generateSaran: async () => {
            throw new Error('Invalid JSON from model')
          },
        },
      ),
    ).rejects.toThrow('Invalid JSON from model')

    expect(articles.get(40)?.saranStatus).toBe('error')
    expect(articles.get(40)?.saranError).toBe('Invalid JSON from model')

    await expect(
      generateSaranForArticle(
        { articleId: 41 },
        {
          repo,
          generateSaran: async () => {
            throw new Error('429 RESOURCE_EXHAUSTED: Quota exceeded')
          },
        },
      ),
    ).rejects.toThrow(SaranRateLimitError)

    expect(articles.get(41)?.saranStatus).toBe('pending')
  })

  it('throws SaranServiceUnavailableError on 503 without retrying and leaves pending Article pending', async () => {
    const statusErrArticle = makeArticle({ id: 42, url: null })
    const messageErrArticle = makeArticle({ id: 43, url: null })
    const { repo, articles } = createInMemorySaranRepo([
      statusErrArticle,
      messageErrArticle,
    ])

    const generateStatus503 = vi.fn(async () => {
      throw Object.assign(new Error('Model overloaded'), { status: 503 })
    })

    await expect(
      generateSaranForArticle(
        { articleId: 42 },
        { repo, generateSaran: generateStatus503 },
      ),
    ).rejects.toThrow(SaranServiceUnavailableError)

    expect(generateStatus503).toHaveBeenCalledTimes(1)
    expect(articles.get(42)?.saranStatus).toBe('pending')
    expect(articles.get(42)?.saranError).toBeNull()
    expect(articles.get(42)?.saranProcessedAt).toBeNull()

    const generateUnavailableMsg = vi.fn(async () => {
      throw new Error('503 UNAVAILABLE: High demand')
    })

    const caught = await generateSaranForArticle(
      { articleId: 43 },
      { repo, generateSaran: generateUnavailableMsg },
    ).catch((err) => err)

    expect(caught).toBeInstanceOf(SaranServiceUnavailableError)
    expect(caught.status).toBe(503)
    expect(generateUnavailableMsg).toHaveBeenCalledTimes(1)
    expect(articles.get(43)?.saranStatus).toBe('pending')
    expect(articles.get(43)?.saranError).toBeNull()
    expect(articles.get(43)?.saranProcessedAt).toBeNull()
  })

  it('writes no status across two 503 attempts on a pending Article, keeping it pending and listed', async () => {
    const article = makeArticle({ id: 45, url: null })
    const { repo, articles } = createInMemorySaranRepo([article])
    const markStatus = vi.spyOn(repo, 'markArticleSaranStatus')
    const generateSaran = vi.fn(async () => {
      throw new Error('503 UNAVAILABLE: model overloaded')
    })

    for (let attempt = 0; attempt < 2; attempt += 1) {
      await expect(
        generateSaranForArticle({ articleId: 45 }, { repo, generateSaran }),
      ).rejects.toThrow(SaranServiceUnavailableError)
    }

    expect(generateSaran).toHaveBeenCalledTimes(2)
    expect(markStatus).not.toHaveBeenCalled()
    expect(articles.get(45)?.saranStatus).toBe('pending')
    expect(articles.get(45)?.saranError).toBeNull()
    expect(articles.get(45)?.saranProcessedAt).toBeNull()
    await expect(repo.listPendingArticleIds()).resolves.toContain(45)
  })

  it('resets a retried error Article to pending with cleared error metadata when hitting 503', async () => {
    const errored = makeArticle({
      id: 44,
      url: null,
      saranStatus: 'error',
      saranError: 'Previous timeout',
      saranProcessedAt: new Date('2026-11-30T12:00:00Z'),
    })
    const { repo, articles } = createInMemorySaranRepo([errored])

    const generateSaran = vi.fn(async () => {
      throw new Error('UNAVAILABLE: server busy')
    })

    await expect(
      generateSaranForArticle(
        { articleId: 44, retry: true },
        { repo, generateSaran },
      ),
    ).rejects.toThrow(SaranServiceUnavailableError)

    expect(generateSaran).toHaveBeenCalledTimes(1)
    expect(articles.get(44)?.saranStatus).toBe('pending')
    expect(articles.get(44)?.saranError).toBeNull()
    expect(articles.get(44)?.saranProcessedAt).toBeNull()
  })

  it('loads Personas from the repository, caps n to catalog size, and forwards exact descriptions to generateSaran', async () => {
    const url = 'https://news.example.com/single-persona-test'
    const catalog = ['gaya satu yang khas', 'gaya dua yang ramah']
    const article = makeArticle({ id: 50, url })
    const { repo } = createInMemorySaranRepo([article], catalog)
    const listPersonasSpy = vi.spyOn(repo, 'listPersonas')
    const expectedPlan = planSaranForArticle(url, catalog)

    const generateSaran = vi.fn<GenerateSaranFn>(async (input) => {
      expect(input.n).toBe(expectedPlan.n)
      expect(input.n).toBeLessThanOrEqual(catalog.length)
      expect(input.personas).toEqual(expectedPlan.personas)
      return {
        saran_list: [
          {
            masalah: 'Warga kekurangan air bersih.',
            saran: 'Bangun jaringan pipa air bersih.',
            bukti_kutipan: 'sulitnya akses air bersih sejak bulan Agustus',
          },
        ],
      }
    })

    const result = await generateSaranForArticle(
      { articleId: 50 },
      { repo, generateSaran, fetch: async () => new Response('', { status: 404 }) },
    )

    expect(listPersonasSpy).toHaveBeenCalledTimes(1)
    expect(generateSaran).toHaveBeenCalledTimes(1)
    expect(result.status).toBe('completed')
    expect(result.saran[0]?.persona).toBe(expectedPlan.personas[0])
  })

  it('fails fast with SaranValidationError when Persona catalog is empty without changing Article status', async () => {
    const article = makeArticle({ id: 51, url: null, saranStatus: 'pending' })
    const { repo, articles } = createInMemorySaranRepo([article], [])
    const markStatus = vi.spyOn(repo, 'markArticleSaranStatus')
    const generateSaran = vi.fn<GenerateSaranFn>()

    await expect(
      generateSaranForArticle({ articleId: 51 }, { repo, generateSaran }),
    ).rejects.toThrow(SaranValidationError)

    expect(generateSaran).not.toHaveBeenCalled()
    expect(markStatus).not.toHaveBeenCalled()
    expect(articles.get(51)?.saranStatus).toBe('pending')
    expect(articles.get(51)?.saranError).toBeNull()
    expect(articles.get(51)?.saranProcessedAt).toBeNull()
  })

  it('reports the actionable empty-catalog error before scraping an Article with no extractable text, leaving it pending', async () => {
    const article = makeArticle({
      id: 52,
      url: 'https://news.example.com/empty-body',
      contentText: null,
      saranStatus: 'pending',
    })
    const { repo, articles } = createInMemorySaranRepo([article], [])
    const markStatus = vi.spyOn(repo, 'markArticleSaranStatus')
    const fetchMock = vi.fn(async () => new Response('', { status: 200 }))
    const generateSaran = vi.fn<GenerateSaranFn>()

    await expect(
      generateSaranForArticle(
        { articleId: 52 },
        { repo, fetch: fetchMock, generateSaran },
      ),
    ).rejects.toThrow(
      'No Personas are configured. Add at least one Persona on /personas before generating Saran.',
    )

    expect(fetchMock).not.toHaveBeenCalled()
    expect(generateSaran).not.toHaveBeenCalled()
    expect(markStatus).not.toHaveBeenCalled()
    expect(articles.get(52)?.saranStatus).toBe('pending')
    expect(articles.get(52)?.saranError).toBeNull()
    expect(articles.get(52)?.saranProcessedAt).toBeNull()
  })

  it('throws SaranNotFoundError for unknown articleId', async () => {
    const { repo } = createInMemorySaranRepo([])
    await expect(
      generateSaranForArticle({ articleId: 999 }, { repo }),
    ).rejects.toThrow(SaranNotFoundError)
  })

  it('keeps Manual Saran when regenerating an Article', async () => {
    const article = makeArticle({ id: 50, url: null })
    const { repo, manualSaran, saranRows } = createInMemorySaranRepo([article])
    const manualRecord: Saran = {
      id: 900,
      saran: 'Saran manual dari kotak saran.',
      createdAt: new Date('2026-11-01T00:00:00Z'),
    }
    manualSaran.push(manualRecord)

    const generateSaran: GenerateSaranFn = vi.fn(async () => ({
      saran_list: [
        {
          masalah: 'Warga kesulitan air bersih.',
          saran: 'Segera bangun jaringan pipa air bersih.',
          bukti_kutipan: 'sulitnya akses air bersih sejak bulan Agustus',
        },
      ],
    }))

    const result = await generateSaranForArticle(
      { articleId: 50 },
      {
        repo,
        generateSaran,
        now: () => new Date('2026-12-01T00:00:00Z'),
      },
    )

    expect(result.status).toBe('completed')
    expect(manualSaran).toEqual([manualRecord])
    expect(saranRows.every((row) => row.articleId === 50)).toBe(true)
  })
})

describe('listPendingArticleIds', () => {
  it('returns ordered IDs of pending Articles only, strictly excluding completed, no_problem, and error', async () => {
    const { repo } = createInMemorySaranRepo([
      makeArticle({ id: 15, saranStatus: 'pending' }),
      makeArticle({ id: 2, saranStatus: 'completed' }),
      makeArticle({ id: 9, saranStatus: 'no_problem' }),
      makeArticle({ id: 4, saranStatus: 'pending' }),
      makeArticle({ id: 11, saranStatus: 'error', saranError: 'timeout' }),
      makeArticle({ id: 7, saranStatus: 'pending' }),
    ])

    const ids = await repo.listPendingArticleIds()
    expect(ids).toEqual([4, 7, 15])
  })
})

function makeSaranListItem(
  overrides: Partial<SaranListItem> = {},
): SaranListItem {
  return {
    id: 1,
    articleId: 101,
    articleTitle: 'Berita Daerah',
    articleUrl: 'https://example.com/articles/101',
    feedId: 1,
    feedTitle: 'Civic News',
    persona: 'mahasiswa yang santai',
    masalah: 'Masalah umum.',
    saran: 'Saran umum.',
    buktiKutipan: 'kutipan umum',
    createdAt: new Date('2026-11-15T10:00:00.000Z'),
    ...overrides,
  }
}

function makeManualSaranRecord(
  overrides: Partial<ManualSaranRecord> = {},
): ManualSaranRecord {
  return {
    id: 1000,
    saran: 'Saran manual dari kotak saran.',
    createdAt: new Date('2026-11-15T10:00:00.000Z'),
    ...overrides,
  }
}

function createInMemorySaranListRepo(
  initialItems: SaranListItem[] = [],
  initialManualItems: ManualSaranRecord[] = [],
): SaranListRepository {
  return {
    async listManualSaran(query) {
      let filtered = [...initialManualItems]

      if (query.query !== undefined) {
        const needle = query.query.toLowerCase()
        filtered = filtered.filter((item) =>
          item.saran.toLowerCase().includes(needle),
        )
      }
      if (query.from !== undefined) {
        const fromMs = query.from.getTime()
        filtered = filtered.filter((item) => item.createdAt.getTime() >= fromMs)
      }
      if (query.to !== undefined) {
        const toMs = query.to.getTime()
        filtered = filtered.filter((item) => item.createdAt.getTime() <= toMs)
      }

      const sorted = filtered.sort((a, b) => {
        const timeDiff =
          query.sortOrder === 'asc'
            ? a.createdAt.getTime() - b.createdAt.getTime()
            : b.createdAt.getTime() - a.createdAt.getTime()
        if (timeDiff !== 0) return timeDiff
        return query.sortOrder === 'asc' ? a.id - b.id : b.id - a.id
      })
      return {
        items: sorted.slice(query.offset, query.offset + query.limit),
        totalCount: sorted.length,
      }
    },
    async listSaran(query: GeneratedSaranListQuery) {
      let filtered = [...initialItems]

      if (query.query !== undefined) {
        const needle = query.query.toLowerCase()
        filtered = filtered.filter(
          (item) =>
            item.masalah.toLowerCase().includes(needle) ||
            item.saran.toLowerCase().includes(needle) ||
            item.buktiKutipan.toLowerCase().includes(needle),
        )
      }
      if (query.feedId !== undefined) {
        filtered = filtered.filter((item) => item.feedId === query.feedId)
      }
      if (query.persona !== undefined) {
        filtered = filtered.filter((item) => item.persona === query.persona)
      }
      if (query.from !== undefined) {
        const fromMs = query.from.getTime()
        filtered = filtered.filter((item) => item.createdAt.getTime() >= fromMs)
      }
      if (query.to !== undefined) {
        const toMs = query.to.getTime()
        filtered = filtered.filter((item) => item.createdAt.getTime() <= toMs)
      }

      const sorted = filtered.sort((a, b) => {
        const timeDiff =
          query.sortOrder === 'asc'
            ? a.createdAt.getTime() - b.createdAt.getTime()
            : b.createdAt.getTime() - a.createdAt.getTime()
        if (timeDiff !== 0) return timeDiff
        return query.sortOrder === 'asc' ? a.id - b.id : b.id - a.id
      })
      return {
        items: sorted.slice(query.offset, query.offset + query.limit),
        totalCount: sorted.length,
      }
    },
    async listPersonas() {
      return Array.from(
        new Set(
          initialItems
            .map((item) => item.persona.trim())
            .filter((p) => p.length > 0),
        ),
      ).sort((a, b) => a.localeCompare(b))
    },
  }
}

describe('listSaran', () => {
  it('returns empty pagination metadata when no Saran records exist', async () => {
    const repo = createInMemorySaranListRepo([])
    const result = await listSaran({}, { repo })

    expect(result).toEqual({
      scope: 'generated',
      items: [],
      totalCount: 0,
      page: 1,
      pageSize: SARAN_PAGE_SIZE,
      totalPages: 0,
    })
  })

  it('paginates 25 Saran rows per page ordered newest-first with Feed and Article metadata', async () => {
    const items: SaranListItem[] = Array.from({ length: 30 }, (_, index) => {
      const id = index + 1
      return {
        id,
        articleId: 100 + id,
        articleTitle: `Article ${id}`,
        articleUrl: id % 2 === 0 ? `https://example.com/articles/${id}` : null,
        feedId: 1,
        feedTitle: 'Civic News',
        persona: 'mahasiswa yang santai',
        masalah: `Masalah ${id}`,
        saran: `Saran ${id}`,
        buktiKutipan: `Kutipan ${id}`,
        createdAt: new Date(Date.UTC(2026, 10, 1, 0, index, 0)),
      }
    })

    const repo = createInMemorySaranListRepo(items)

    const page1 = await listSaran({ page: 1 }, { repo })
    expect(page1.page).toBe(1)
    expect(page1.pageSize).toBe(25)
    expect(page1.totalCount).toBe(30)
    expect(page1.totalPages).toBe(2)
    expect(page1.items).toHaveLength(25)
    expect(page1.items[0]?.id).toBe(30)
    expect(page1.items[24]?.id).toBe(6)

    const page2 = await listSaran({ page: 2 }, { repo })
    expect(page2.page).toBe(2)
    expect(page2.items).toHaveLength(5)
    expect(page2.items[0]?.id).toBe(5)
    expect(page2.items[4]?.id).toBe(1)
  })

  it('rejects invalid page numbers with SaranValidationError', async () => {
    const repo = createInMemorySaranListRepo([])
    await expect(listSaran({ page: 0 }, { repo })).rejects.toThrow(
      SaranValidationError,
    )
    await expect(listSaran({ page: -1 }, { repo })).rejects.toThrow(
      SaranValidationError,
    )
    await expect(listSaran({ page: 1.5 }, { repo })).rejects.toThrow(
      SaranValidationError,
    )
  })

  it('searches case-insensitively across masalah, saran, and buktiKutipan only (excluding persona and articleTitle)', async () => {
    const repo = createInMemorySaranListRepo([
      makeSaranListItem({
        id: 1,
        masalah: 'Warga kesulitan AIR BERSIH di desa.',
        saran: 'Bangun pipa.',
        buktiKutipan: 'jalan kaki',
        persona: 'guru',
        articleTitle: 'Berita Lain',
      }),
      makeSaranListItem({
        id: 2,
        masalah: 'Masalah jalan.',
        saran: 'Perlu air bersih segera.',
        buktiKutipan: 'jalan rusak',
        persona: 'guru',
        articleTitle: 'Berita Lain',
      }),
      makeSaranListItem({
        id: 3,
        masalah: 'Masalah fasilitas.',
        saran: 'Perbaiki fasilitas.',
        buktiKutipan: 'krisis Air Bersih sejak Agustus',
        persona: 'guru',
        articleTitle: 'Berita Lain',
      }),
      makeSaranListItem({
        id: 4,
        masalah: 'Masalah umum.',
        saran: 'Saran umum.',
        buktiKutipan: 'kutipan umum',
        persona: 'petugas air bersih',
        articleTitle: 'Krisis Air Bersih di Kota',
      }),
    ])

    const matched = await listSaran({ query: '  air bersih  ' }, { repo })
    expect(matched.totalCount).toBe(3)
    expect(matched.items.map((item) => item.id).sort()).toEqual([1, 2, 3])

    const blankQuery = await listSaran({ query: '   ' }, { repo })
    expect(blankQuery.totalCount).toBe(4)
  })

  it('filters by feedId and persona and rejects invalid feedId', async () => {
    const repo = createInMemorySaranListRepo([
      makeSaranListItem({ id: 1, feedId: 1, persona: 'guru' }),
      makeSaranListItem({ id: 2, feedId: 2, persona: 'guru' }),
      makeSaranListItem({ id: 3, feedId: 2, persona: 'nelayan' }),
    ])

    const byFeed = await listSaran({ feedId: 2 }, { repo })
    expect(byFeed.totalCount).toBe(2)
    expect(byFeed.items.map((item) => item.id).sort()).toEqual([2, 3])

    const byPersona = await listSaran({ persona: '  guru  ' }, { repo })
    expect(byPersona.totalCount).toBe(2)
    expect(byPersona.items.map((item) => item.id).sort()).toEqual([1, 2])

    const combined = await listSaran({ feedId: 2, persona: 'nelayan' }, { repo })
    expect(combined.totalCount).toBe(1)
    expect(combined.items[0]?.id).toBe(3)

    await expect(listSaran({ feedId: 0 }, { repo })).rejects.toThrow(
      SaranValidationError,
    )
    await expect(listSaran({ feedId: -3 }, { repo })).rejects.toThrow(
      SaranValidationError,
    )
  })

  it('lists distinct personas via listSaranPersonas', async () => {
    const repo = createInMemorySaranListRepo([
      makeSaranListItem({ id: 1, persona: 'nelayan' }),
      makeSaranListItem({ id: 2, persona: 'guru' }),
      makeSaranListItem({ id: 3, persona: 'nelayan' }),
      makeSaranListItem({ id: 4, persona: '  ' }),
    ])

    const personas = await listSaranPersonas({ repo })
    expect(personas).toEqual(['guru', 'nelayan'])
  })

  it('filters createdAt using inclusive GMT+8 day boundaries and rejects invalid date ranges', async () => {
    const repo = createInMemorySaranListRepo([
      makeSaranListItem({
        id: 1,
        // 2026-11-14 23:59:59.999 GMT+8
        createdAt: new Date('2026-11-14T15:59:59.999Z'),
      }),
      makeSaranListItem({
        id: 2,
        // 2026-11-15 00:00:00.000 GMT+8
        createdAt: new Date('2026-11-14T16:00:00.000Z'),
      }),
      makeSaranListItem({
        id: 3,
        // 2026-11-15 23:59:59.999 GMT+8
        createdAt: new Date('2026-11-15T15:59:59.999Z'),
      }),
      makeSaranListItem({
        id: 4,
        // 2026-11-16 00:00:00.000 GMT+8
        createdAt: new Date('2026-11-15T16:00:00.000Z'),
      }),
    ])

    const singleDay = await listSaran(
      { from: '2026-11-15', to: '2026-11-15' },
      { repo },
    )
    expect(singleDay.totalCount).toBe(2)
    expect(singleDay.items.map((item) => item.id).sort()).toEqual([2, 3])

    await expect(
      listSaran({ from: '2026-11-16', to: '2026-11-15' }, { repo }),
    ).rejects.toThrow(SaranValidationError)
    await expect(
      listSaran({ from: 'not-a-date' }, { repo }),
    ).rejects.toThrow(SaranValidationError)
    await expect(listSaran({ to: '2026-99-99' }, { repo })).rejects.toThrow(
      SaranValidationError,
    )
  })

  it('sorts newest-first by default and oldest-first when sortOrder is asc', async () => {
    const repo = createInMemorySaranListRepo([
      makeSaranListItem({
        id: 1,
        createdAt: new Date('2026-11-10T00:00:00.000Z'),
      }),
      makeSaranListItem({
        id: 2,
        createdAt: new Date('2026-11-12T00:00:00.000Z'),
      }),
      makeSaranListItem({
        id: 3,
        createdAt: new Date('2026-11-11T00:00:00.000Z'),
      }),
    ])

    const newestFirst = await listSaran({}, { repo })
    expect(newestFirst.items.map((item) => item.id)).toEqual([2, 3, 1])

    const oldestFirst = await listSaran({ sortOrder: 'asc' }, { repo })
    expect(oldestFirst.items.map((item) => item.id)).toEqual([1, 3, 2])

    await expect(
      listSaran({ sortOrder: 'invalid' as 'asc' }, { repo }),
    ).rejects.toThrow(SaranValidationError)
  })

  it('defaults to the generated scope and tags the result with it', async () => {
    const repo = createInMemorySaranListRepo([makeSaranListItem()])

    const result = await listSaran({}, { repo })

    expect(result.scope).toBe('generated')
  })

  it('lists only manual Saran for the manual scope, applying query and date range but no Feed or Persona filter', async () => {
    const repo = createInMemorySaranListRepo(
      [makeSaranListItem({ id: 1 })],
      [
        makeManualSaranRecord({
          id: 10,
          saran: 'Perlu air bersih di desa.',
          createdAt: new Date('2026-11-15T02:00:00.000Z'),
        }),
        makeManualSaranRecord({
          id: 11,
          saran: 'Air bersih untuk sekolah rusak.',
          createdAt: new Date('2026-11-15T03:00:00.000Z'),
        }),
        makeManualSaranRecord({
          id: 12,
          saran: 'Air bersih untuk sekolah.',
          createdAt: new Date('2026-11-16T02:00:00.000Z'),
        }),
      ],
    )

    const result = await listSaran(
      {
        scope: 'manual',
        query: '  air bersih  ',
        from: '2026-11-15',
        to: '2026-11-15',
        feedId: 99,
        persona: 'guru',
      },
      { repo },
    )

    expect(result.scope).toBe('manual')
    expect(result.items.map((item) => item.id).sort()).toEqual([10, 11])
    expect(result.items[0]).toEqual({
      id: expect.any(Number),
      saran: expect.any(String),
      createdAt: expect.any(Date),
    })
  })

  it('paginates manual Saran with the same page size, newest-first order', async () => {
    const manualItems: ManualSaranRecord[] = Array.from(
      { length: 30 },
      (_, index) => {
        const id = index + 1
        return makeManualSaranRecord({
          id,
          saran: `Manual ${id}`,
          createdAt: new Date(Date.UTC(2026, 10, 1, 0, index, 0)),
        })
      },
    )
    const repo = createInMemorySaranListRepo([], manualItems)

    const page1 = await listSaran({ scope: 'manual', page: 1 }, { repo })
    expect(page1.scope).toBe('manual')
    expect(page1.pageSize).toBe(SARAN_PAGE_SIZE)
    expect(page1.totalCount).toBe(30)
    expect(page1.totalPages).toBe(2)
    expect(page1.items).toHaveLength(SARAN_PAGE_SIZE)
    expect(page1.items[0]?.id).toBe(30)

    const page2 = await listSaran({ scope: 'manual', page: 2 }, { repo })
    expect(page2.items).toHaveLength(5)
    expect(page2.items[0]?.id).toBe(5)
    expect(page2.items[4]?.id).toBe(1)
  })

  it('rejects an unknown scope and invalid manual date ranges', async () => {
    const repo = createInMemorySaranListRepo()

    await expect(
      listSaran({ scope: 'other' as 'manual' }, { repo }),
    ).rejects.toThrow(SaranValidationError)
    await expect(
      listSaran(
        { scope: 'manual', from: '2026-11-16', to: '2026-11-15' },
        { repo },
      ),
    ).rejects.toThrow(SaranValidationError)
  })
})

describe('deleteManualSaran', () => {
  function createInMemorySaranDeleteRepo(
    records: Array<{ id: number; generated?: boolean }>,
  ) {
    const rows = new Map(
      records.map((record) => [
        record.id,
        { generated: record.generated ?? false },
      ]),
    )
    const deleteCalls: number[][] = []
    const repo: SaranDeleteRepository = {
      async deleteManualSaran(ids) {
        deleteCalls.push([...ids])
        const deleted: number[] = []
        for (const id of ids) {
          const row = rows.get(id)
          if (!row || row.generated) continue
          rows.delete(id)
          deleted.push(id)
        }
        return deleted
      },
    }
    return { repo, rows, deleteCalls }
  }

  it('deletes every Manual Saran id in one repo call and reports them as deleted', async () => {
    const { repo, rows, deleteCalls } = createInMemorySaranDeleteRepo([
      { id: 5 },
      { id: 7 },
    ])

    const result = await deleteManualSaran([5, 7], { repo })

    expect(result).toEqual({ deletedIds: [5, 7], missingIds: [] })
    expect(deleteCalls).toEqual([[5, 7]])
    expect(rows.size).toBe(0)
  })

  it('reports Generated and unknown ids as missing while still deleting valid Manual Saran', async () => {
    const { repo, rows } = createInMemorySaranDeleteRepo([
      { id: 6, generated: true },
      { id: 8 },
    ])

    const result = await deleteManualSaran([6, 8, 999], { repo })

    expect(result).toEqual({ deletedIds: [8], missingIds: [6, 999] })
    expect(rows.has(6)).toBe(true)
    expect(rows.has(8)).toBe(false)
  })

  it('returns every id as missing when nothing can be deleted', async () => {
    const { repo, rows } = createInMemorySaranDeleteRepo([
      { id: 6, generated: true },
    ])

    const result = await deleteManualSaran([6, 999], { repo })

    expect(result).toEqual({ deletedIds: [], missingIds: [6, 999] })
    expect(rows.has(6)).toBe(true)
  })

  it('rejects empty, duplicated, non-positive, non-integer, and over-cap id lists with SaranValidationError without touching the repo', async () => {
    const { repo } = createInMemorySaranDeleteRepo([{ id: 1 }])
    const deleteSpy = vi.spyOn(repo, 'deleteManualSaran')

    const invalidPayloads: number[][] = [
      [],
      [1, 1],
      [0],
      [-3],
      [1.5],
      [Number.NaN],
      Array.from({ length: 101 }, (_, index) => index + 1),
    ]

    for (const ids of invalidPayloads) {
      await expect(deleteManualSaran(ids, { repo })).rejects.toBeInstanceOf(
        SaranValidationError,
      )
    }

    expect(deleteSpy).not.toHaveBeenCalled()
  })
})

describe('createDrizzleSaranRepository', () => {
  it('lists Persona descriptions from the personas table ordered by ascending id', async () => {
    const orderBy = vi.fn().mockResolvedValue([
      { description: 'persona pertama' },
      { description: 'persona kedua' },
    ])
    const from = vi.fn().mockReturnValue({ orderBy })
    const select = vi.fn().mockReturnValue({ from })

    const db = { select } as unknown as Parameters<
      typeof createDrizzleSaranRepository
    >[0]

    const repo = createDrizzleSaranRepository(db)
    const result = await repo.listPersonas()

    expect(result).toEqual(['persona pertama', 'persona kedua'])
  })

  it('replaces Generated Saran in one batched transaction with bulk parent and child inserts', async () => {
    const processedAt = new Date('2026-12-01T00:00:00Z')
    const execute = vi.fn().mockResolvedValue({
      rows: [{ id: 101 }, { id: 102 }],
    })
    const batch = vi.fn().mockResolvedValue([])

    const clearQuery = { name: 'clearGeneratedSaran' }
    const deleteWhere = vi.fn().mockReturnValue(clearQuery)
    const deleteRows = vi.fn().mockReturnValue({ where: deleteWhere })

    const parentQuery = { name: 'parentInsert' }
    const parentValues = vi.fn().mockReturnValue(parentQuery)
    const childQuery = { name: 'childInsert' }
    const childValues = vi.fn().mockReturnValue(childQuery)
    const insert = vi
      .fn()
      .mockReturnValueOnce({ values: parentValues })
      .mockReturnValueOnce({ values: childValues })

    const markQuery = { name: 'markArticleCompleted' }
    const updateWhere = vi.fn().mockReturnValue(markQuery)
    const updateSet = vi.fn().mockReturnValue({ where: updateWhere })
    const updateRows = vi.fn().mockReturnValue({ set: updateSet })

    const db = {
      execute,
      batch,
      delete: deleteRows,
      insert,
      update: updateRows,
    } as unknown as Parameters<typeof createDrizzleSaranRepository>[0]

    const repo = createDrizzleSaranRepository(db)
    const result = await repo.saveCompletedSaran({
      articleId: 7,
      items: [
        { masalah: 'M1', saran: 'S1', buktiKutipan: 'K1', persona: 'P1' },
        { masalah: 'M2', saran: 'S2', buktiKutipan: 'K2', persona: 'P2' },
      ],
      processedAt,
    })

    // Parent ids are reserved once, before the batched writes.
    expect(execute).toHaveBeenCalledTimes(1)

    // Only Generated Saran are cleared; the parent Manual Saran rows stay.
    expect(deleteRows).toHaveBeenCalledTimes(1)
    expect(deleteRows).toHaveBeenCalledWith(generatedSaran)
    expect(deleteWhere).toHaveBeenCalledTimes(1)

    expect(insert).toHaveBeenNthCalledWith(1, saran)
    expect(parentValues).toHaveBeenCalledWith([
      { id: 101, saran: 'S1', createdAt: processedAt },
      { id: 102, saran: 'S2', createdAt: processedAt },
    ])

    expect(insert).toHaveBeenNthCalledWith(2, generatedSaran)
    expect(childValues).toHaveBeenCalledWith([
      {
        saranId: 101,
        articleId: 7,
        masalah: 'M1',
        buktiKutipan: 'K1',
        persona: 'P1',
      },
      {
        saranId: 102,
        articleId: 7,
        masalah: 'M2',
        buktiKutipan: 'K2',
        persona: 'P2',
      },
    ])

    expect(updateRows).toHaveBeenCalledWith(articles)
    expect(updateSet).toHaveBeenCalledWith({
      saranStatus: 'completed',
      saranError: null,
      saranProcessedAt: processedAt,
    })

    // All four writes go through one batched transaction.
    expect(batch).toHaveBeenCalledTimes(1)
    expect(batch).toHaveBeenCalledWith([
      clearQuery,
      parentQuery,
      childQuery,
      markQuery,
    ])

    expect(result).toEqual([
      {
        id: 101,
        articleId: 7,
        masalah: 'M1',
        saran: 'S1',
        buktiKutipan: 'K1',
        persona: 'P1',
        createdAt: processedAt,
      },
      {
        id: 102,
        articleId: 7,
        masalah: 'M2',
        saran: 'S2',
        buktiKutipan: 'K2',
        persona: 'P2',
        createdAt: processedAt,
      },
    ])
  })
})
