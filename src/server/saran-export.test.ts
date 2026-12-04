import { describe, expect, it } from 'vitest'
import { handleSaranExportRequest } from './saran-export-core'
import { createSessionToken, getSessionSecret, SESSION_COOKIE_NAME } from './session'

describe('handleSaranExportRequest', () => {
  it('returns 401 when the request has no valid session cookie', async () => {
    const request = new Request('http://localhost/api/saran/export?format=csv')

    const response = await handleSaranExportRequest(request, {
      repo: { listSaranForExport: async () => [] },
    })

    expect(response.status).toBe(401)
    expect(await response.json()).toEqual({
      error: 'Unauthorized: valid workspace session required.',
    })
  })

  it('returns 401 when the session cookie is tampered', async () => {
    const request = new Request('http://localhost/api/saran/export?format=csv', {
      headers: {
        cookie: `${SESSION_COOKIE_NAME}=tampered.token`,
      },
    })

    const response = await handleSaranExportRequest(request, {
      repo: { listSaranForExport: async () => [] },
    })

    expect(response.status).toBe(401)
  })

  it('allows authenticated requests with a valid session cookie', async () => {
    const token = createSessionToken(getSessionSecret())
    const request = new Request('http://localhost/api/saran/export?format=csv', {
      headers: {
        cookie: `${SESSION_COOKIE_NAME}=${token}`,
      },
    })

    const response = await handleSaranExportRequest(request, {
      repo: { listSaranForExport: async () => [] },
    })

    expect(response.status).toBe(200)
  })

  it('exports RFC-4180 escaped CSV with header row for format=csv', async () => {
    const token = createSessionToken(getSessionSecret())
    const request = new Request('http://localhost/api/saran/export?format=csv', {
      headers: {
        cookie: `${SESSION_COOKIE_NAME}=${token}`,
      },
    })

    const response = await handleSaranExportRequest(request, {
      repo: {
        listSaranForExport: async () => [
          {
            article_url: 'https://example.com/news/1',
            masalah: 'Jalan rusak, berlubang',
            saran: 'Tolong perbaiki "segera"\nya pak',
            bukti_kutipan: 'warga mengeluh "jalan rusak"\r\ndan berlubang',
            persona: 'bapak pedagang kecil, bahasa lugas',
          },
        ],
      },
    })

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('text/csv; charset=utf-8')
    expect(response.headers.get('content-disposition')).toBe(
      'attachment; filename="saran-dataset.csv"',
    )

    const body = await response.text()
    expect(body).toBe(
      [
        'article_url,masalah,saran,bukti_kutipan,persona',
        'https://example.com/news/1,"Jalan rusak, berlubang","Tolong perbaiki ""segera""\nya pak","warga mengeluh ""jalan rusak""\r\ndan berlubang","bapak pedagang kecil, bahasa lugas"',
      ].join('\r\n') + '\r\n',
    )
  })

  it('exports one JSON object per line for format=jsonl', async () => {
    const token = createSessionToken(getSessionSecret())
    const request = new Request('http://localhost/api/saran/export?format=jsonl', {
      headers: {
        cookie: `${SESSION_COOKIE_NAME}=${token}`,
      },
    })

    const rows = [
      {
        article_url: 'https://example.com/news/1',
        masalah: 'Masalah 1',
        saran: 'Saran 1',
        bukti_kutipan: 'Kutipan 1',
        persona: 'mahasiswa yang santai',
      },
      {
        article_url: 'https://example.com/news/2',
        masalah: 'Masalah 2',
        saran: 'Saran 2',
        bukti_kutipan: 'Kutipan 2',
        persona: 'guru yang menjelaskan dengan runtut',
      },
    ]

    const response = await handleSaranExportRequest(request, {
      repo: {
        listSaranForExport: async () => rows,
      },
    })

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe(
      'application/x-ndjson; charset=utf-8',
    )
    expect(response.headers.get('content-disposition')).toBe(
      'attachment; filename="saran-dataset.jsonl"',
    )

    const body = await response.text()
    const lines = body.trim().split('\n')
    expect(lines).toHaveLength(2)
    expect(JSON.parse(lines[0])).toEqual(rows[0])
    expect(JSON.parse(lines[1])).toEqual(rows[1])
  })

  it('returns 400 when format is missing or unsupported', async () => {
    const token = createSessionToken(getSessionSecret())
    const request = new Request('http://localhost/api/saran/export?format=xml', {
      headers: {
        cookie: `${SESSION_COOKIE_NAME}=${token}`,
      },
    })

    const response = await handleSaranExportRequest(request, {
      repo: { listSaranForExport: async () => [] },
    })

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({
      error: 'format must be "csv" or "jsonl".',
    })
  })

  it('forwards feedId and GMT+8 date-range filters to the repository', async () => {
    const token = createSessionToken(getSessionSecret())
    const request = new Request(
      'http://localhost/api/saran/export?format=csv&feedId=7&from=2026-03-10&to=2026-03-15&sortBy=collectedAt',
      {
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=${token}`,
        },
      },
    )

    let receivedQuery: unknown
    const response = await handleSaranExportRequest(request, {
      repo: {
        listSaranForExport: async (query) => {
          receivedQuery = query
          return []
        },
      },
    })

    expect(response.status).toBe(200)
    expect(receivedQuery).toEqual({
      feedId: 7,
      from: new Date('2026-03-10T00:00:00.000+08:00'),
      to: new Date('2026-03-15T23:59:59.999+08:00'),
      sortBy: 'collectedAt',
    })
  })

  it('returns 400 for invalid feedId or inverted date range', async () => {
    const token = createSessionToken(getSessionSecret())

    const badFeedRes = await handleSaranExportRequest(
      new Request('http://localhost/api/saran/export?format=csv&feedId=0', {
        headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` },
      }),
      { repo: { listSaranForExport: async () => [] } },
    )
    expect(badFeedRes.status).toBe(400)

    const badRangeRes = await handleSaranExportRequest(
      new Request(
        'http://localhost/api/saran/export?format=jsonl&from=2026-03-20&to=2026-03-10',
        {
          headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` },
        },
      ),
      { repo: { listSaranForExport: async () => [] } },
    )
    expect(badRangeRes.status).toBe(400)
    expect(await badRangeRes.json()).toEqual({
      error: 'From date must be on or before To date.',
    })
  })

  it('forwards scope=saran filters (query, feedId, persona, GMT+8 dates, sortOrder) to the repository', async () => {
    const token = createSessionToken(getSessionSecret())
    const request = new Request(
      'http://localhost/api/saran/export?format=csv&scope=saran&query=%20air%20bersih%20&feedId=3&persona=nelayan&from=2026-11-01&to=2026-11-30&sortOrder=asc',
      {
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=${token}`,
        },
      },
    )

    let receivedQuery: unknown
    const response = await handleSaranExportRequest(request, {
      repo: {
        listSaranForExport: async (query) => {
          receivedQuery = query
          return []
        },
      },
    })

    expect(response.status).toBe(200)
    expect(receivedQuery).toEqual({
      scope: 'saran',
      query: 'air bersih',
      feedId: 3,
      persona: 'nelayan',
      from: new Date('2026-11-01T00:00:00.000+08:00'),
      to: new Date('2026-11-30T23:59:59.999+08:00'),
      sortOrder: 'asc',
    })
  })

  it('defaults sortOrder to desc for scope=saran and validates scope=saran parameters', async () => {
    const token = createSessionToken(getSessionSecret())

    let receivedQuery: unknown
    const defaultRes = await handleSaranExportRequest(
      new Request(
        'http://localhost/api/saran/export?format=jsonl&scope=saran',
        {
          headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` },
        },
      ),
      {
        repo: {
          listSaranForExport: async (query) => {
            receivedQuery = query
            return []
          },
        },
      },
    )
    expect(defaultRes.status).toBe(200)
    expect(receivedQuery).toEqual({
      scope: 'saran',
      sortOrder: 'desc',
    })

    const badSortRes = await handleSaranExportRequest(
      new Request(
        'http://localhost/api/saran/export?format=csv&scope=saran&sortOrder=sideways',
        {
          headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` },
        },
      ),
      { repo: { listSaranForExport: async () => [] } },
    )
    expect(badSortRes.status).toBe(400)
    expect(await badSortRes.json()).toEqual({
      error: 'sortOrder must be "asc" or "desc".',
    })

    const badScopeRes = await handleSaranExportRequest(
      new Request(
        'http://localhost/api/saran/export?format=csv&scope=unknown',
        {
          headers: { cookie: `${SESSION_COOKIE_NAME}=${token}` },
        },
      ),
      { repo: { listSaranForExport: async () => [] } },
    )
    expect(badScopeRes.status).toBe(400)

    const unauthRes = await handleSaranExportRequest(
      new Request('http://localhost/api/saran/export?format=csv&scope=saran'),
      { repo: { listSaranForExport: async () => [] } },
    )
    expect(unauthRes.status).toBe(401)
  })
})
