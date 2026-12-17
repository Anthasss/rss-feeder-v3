import { describe, expect, it } from 'vitest'
import {
  handleManualSaranRequest,
  MAX_MANUAL_SARAN_LENGTH,
  type ManualSaranRecord,
  type ManualSaranRepository,
} from './manual-saran-core'

const API_SECRET = 'saran-secret'
const ALLOWED_ORIGIN = 'https://kotak-saran.example.com'

function createInMemoryManualSaranRepo(): {
  repo: ManualSaranRepository
  rows: ManualSaranRecord[]
} {
  const rows: ManualSaranRecord[] = []
  let nextId = 1

  return {
    rows,
    repo: {
      async insertManualSaran({ saran, createdAt }) {
        const row = { id: nextId++, saran, createdAt }
        rows.push(row)
        return { ...row }
      },
    },
  }
}

function makeRequest(
  options: {
    method?: string
    origin?: string | null
    authorization?: string | null
    body?: unknown
    rawBody?: string
  } = {},
): Request {
  const method = options.method ?? 'POST'
  const headers = new Headers()
  const origin =
    options.origin === undefined ? ALLOWED_ORIGIN : options.origin
  if (origin !== null) headers.set('origin', origin)
  const authorization =
    options.authorization === undefined
      ? `Bearer ${API_SECRET}`
      : options.authorization
  if (authorization !== null) headers.set('authorization', authorization)
  headers.set('content-type', 'application/json')

  const body =
    method === 'OPTIONS'
      ? undefined
      : (options.rawBody ?? JSON.stringify(options.body ?? { saran: 'Tolong perbaiki jalan desa.' }))

  return new Request('https://example.com/api/saran', {
    method,
    headers,
    body,
  })
}

describe('handleManualSaranRequest', () => {
  it('rejects a missing or invalid bearer secret with 401 and inserts nothing', async () => {
    const { repo, rows } = createInMemoryManualSaranRepo()

    const missingRes = await handleManualSaranRequest(makeRequest({ authorization: null }), {
      repo,
      apiSecret: API_SECRET,
      allowedOrigin: ALLOWED_ORIGIN,
    })
    expect(missingRes.status).toBe(401)

    const wrongSchemeRes = await handleManualSaranRequest(
      makeRequest({ authorization: 'Basic saran-secret' }),
      { repo, apiSecret: API_SECRET, allowedOrigin: ALLOWED_ORIGIN },
    )
    expect(wrongSchemeRes.status).toBe(401)

    const wrongSecretRes = await handleManualSaranRequest(
      makeRequest({ authorization: 'Bearer wrong-secret' }),
      { repo, apiSecret: API_SECRET, allowedOrigin: ALLOWED_ORIGIN },
    )
    expect(wrongSecretRes.status).toBe(401)

    const unsetSecretRes = await handleManualSaranRequest(makeRequest(), {
      repo,
      apiSecret: '',
      allowedOrigin: ALLOWED_ORIGIN,
    })
    expect(unsetSecretRes.status).toBe(401)

    expect(rows).toHaveLength(0)
  })

  it('inserts exactly one plain Saran and returns 201 with id, trimmed saran and createdAt', async () => {
    const { repo, rows } = createInMemoryManualSaranRepo()
    const now = new Date('2026-02-03T04:05:06.000Z')

    const res = await handleManualSaranRequest(
      makeRequest({ body: { saran: '  Tolong perbaiki jalan desa.  ' } }),
      {
        repo,
        apiSecret: API_SECRET,
        allowedOrigin: ALLOWED_ORIGIN,
        now: () => now,
      },
    )

    expect(res.status).toBe(201)
    expect(await res.json()).toEqual({
      id: 1,
      saran: 'Tolong perbaiki jalan desa.',
      createdAt: now.toISOString(),
    })
    expect(rows).toEqual([
      { id: 1, saran: 'Tolong perbaiki jalan desa.', createdAt: now },
    ])
    expect(Object.keys(rows[0]).sort()).toEqual(['createdAt', 'id', 'saran'])
  })

  it('accepts duplicate Saran text instead of silently dropping repeats', async () => {
    const { repo, rows } = createInMemoryManualSaranRepo()
    const deps = {
      repo,
      apiSecret: API_SECRET,
      allowedOrigin: ALLOWED_ORIGIN,
    }

    const first = await handleManualSaranRequest(
      makeRequest({ body: { saran: 'Sama persis.' } }),
      deps,
    )
    const second = await handleManualSaranRequest(
      makeRequest({ body: { saran: 'Sama persis.' } }),
      deps,
    )

    expect(first.status).toBe(201)
    expect(second.status).toBe(201)
    expect(rows).toHaveLength(2)
    expect(rows.map((row) => row.saran)).toEqual(['Sama persis.', 'Sama persis.'])
  })

  it('rejects missing, non-string, empty, malformed, or over-long Saran with 400', async () => {
    const cases: Array<{ label: string; body?: unknown; rawBody?: string }> = [
      { label: 'missing field', body: {} },
      { label: 'non-string', body: { saran: 123 } },
      { label: 'null', body: { saran: null } },
      { label: 'empty', body: { saran: '' } },
      { label: 'whitespace only', body: { saran: '   ' } },
      {
        label: 'over 2000 characters',
        body: { saran: 'a'.repeat(MAX_MANUAL_SARAN_LENGTH + 1) },
      },
      { label: 'malformed JSON', rawBody: '{' },
    ]

    for (const testCase of cases) {
      const { repo, rows } = createInMemoryManualSaranRepo()
      const res = await handleManualSaranRequest(makeRequest(testCase), {
        repo,
        apiSecret: API_SECRET,
        allowedOrigin: ALLOWED_ORIGIN,
      })
      expect(res.status, testCase.label).toBe(400)
      expect(rows, testCase.label).toHaveLength(0)
    }
  })

  it('accepts Saran exactly at the 2000 character limit', async () => {
    const { repo, rows } = createInMemoryManualSaranRepo()
    const text = 'a'.repeat(MAX_MANUAL_SARAN_LENGTH)

    const res = await handleManualSaranRequest(
      makeRequest({ body: { saran: text } }),
      { repo, apiSecret: API_SECRET, allowedOrigin: ALLOWED_ORIGIN },
    )

    expect(res.status).toBe(201)
    expect(rows[0]?.saran).toHaveLength(MAX_MANUAL_SARAN_LENGTH)
  })

  it('answers OPTIONS preflight with 204, allowed methods and headers, echoing the configured origin', async () => {
    const { repo, rows } = createInMemoryManualSaranRepo()

    const res = await handleManualSaranRequest(
      makeRequest({ method: 'OPTIONS', authorization: null }),
      { repo, apiSecret: API_SECRET, allowedOrigin: ALLOWED_ORIGIN },
    )

    expect(res.status).toBe(204)
    expect(res.headers.get('access-control-allow-origin')).toBe(ALLOWED_ORIGIN)
    expect(res.headers.get('vary')).toMatch(/origin/i)
    expect(res.headers.get('access-control-allow-methods')).toBe(
      'POST, OPTIONS',
    )
    expect(res.headers.get('access-control-allow-headers')).toBe(
      'Authorization, Content-Type',
    )
    expect(rows).toHaveLength(0)
  })

  it('omits Access-Control-Allow-Origin for other origins but always sends Vary: Origin', async () => {
    const { repo } = createInMemoryManualSaranRepo()
    const deps = {
      repo,
      apiSecret: API_SECRET,
      allowedOrigin: ALLOWED_ORIGIN,
    }

    const otherOrigin = 'https://not-allowed.example.com'
    const preflightRes = await handleManualSaranRequest(
      makeRequest({ method: 'OPTIONS', origin: otherOrigin }),
      deps,
    )
    expect(preflightRes.status).toBe(204)
    expect(
      preflightRes.headers.get('access-control-allow-origin'),
    ).toBeNull()
    expect(preflightRes.headers.get('vary')).toMatch(/origin/i)

    const postRes = await handleManualSaranRequest(
      makeRequest({ origin: otherOrigin }),
      deps,
    )
    expect(postRes.status).toBe(201)
    expect(postRes.headers.get('access-control-allow-origin')).toBeNull()
    expect(postRes.headers.get('vary')).toMatch(/origin/i)

    const unauthorizedRes = await handleManualSaranRequest(
      makeRequest({ origin: otherOrigin, authorization: null }),
      deps,
    )
    expect(unauthorizedRes.status).toBe(401)
    expect(unauthorizedRes.headers.get('vary')).toMatch(/origin/i)
  })

  it('sends Access-Control-Allow-Origin on POST responses when the origin matches', async () => {
    const { repo } = createInMemoryManualSaranRepo()

    const res = await handleManualSaranRequest(makeRequest(), {
      repo,
      apiSecret: API_SECRET,
      allowedOrigin: ALLOWED_ORIGIN,
    })

    expect(res.status).toBe(201)
    expect(res.headers.get('access-control-allow-origin')).toBe(ALLOWED_ORIGIN)
    expect(res.headers.get('vary')).toMatch(/origin/i)
  })
})
