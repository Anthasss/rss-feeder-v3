import { getDb, saran } from '@/db'
import { verifyBearerSecret } from './bearer-auth'

export const MAX_MANUAL_SARAN_LENGTH = 2000

export const DEFAULT_SARAN_API_ALLOWED_ORIGIN =
  'https://kotak-saran.example.com'

const INVALID_SARAN_MESSAGE = `Saran must be a non-empty string of at most ${MAX_MANUAL_SARAN_LENGTH} characters.`

export interface ManualSaranRecord {
  id: number
  saran: string
  createdAt: Date
}

export interface ManualSaranRepository {
  insertManualSaran: (input: {
    saran: string
    createdAt: Date
  }) => Promise<ManualSaranRecord>
}

export interface ManualSaranHandlerDeps {
  repo?: ManualSaranRepository
  apiSecret?: string
  allowedOrigin?: string
  now?: () => Date
}

export function createDrizzleManualSaranRepository(
  db = getDb(),
): ManualSaranRepository {
  return {
    async insertManualSaran({ saran: text, createdAt }) {
      const [row] = await db
        .insert(saran)
        .values({ saran: text, createdAt })
        .returning({
          id: saran.id,
          saran: saran.saran,
          createdAt: saran.createdAt,
        })
      if (!row) {
        throw new Error('Failed to insert Saran.')
      }
      return row
    },
  }
}

function parseSaranText(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return null
  }
  const value = (payload as { saran?: unknown }).saran
  if (typeof value !== 'string') {
    return null
  }
  const trimmed = value.trim()
  if (!trimmed || trimmed.length > MAX_MANUAL_SARAN_LENGTH) {
    return null
  }
  return trimmed
}

/**
 * Builds the CORS headers for a request. The allowed origin is echoed only
 * when it matches; `Vary: Origin` is always present so caches stay correct.
 */
function buildCorsHeaders(request: Request, allowedOrigin: string): Headers {
  const headers = new Headers()
  headers.set('Vary', 'Origin')

  const origin = request.headers.get('origin')
  if (origin && origin === allowedOrigin) {
    headers.set('Access-Control-Allow-Origin', origin)
  }

  return headers
}

function jsonResponse(
  body: unknown,
  status: number,
  corsHeaders: Headers,
): Response {
  return Response.json(body, { status, headers: corsHeaders })
}

export async function handleManualSaranRequest(
  request: Request,
  deps: ManualSaranHandlerDeps = {},
): Promise<Response> {
  const allowedOrigin =
    deps.allowedOrigin !== undefined
      ? deps.allowedOrigin
      : (process.env.SARAN_API_ALLOWED_ORIGIN ??
        DEFAULT_SARAN_API_ALLOWED_ORIGIN)
  const corsHeaders = buildCorsHeaders(request, allowedOrigin)

  if (request.method === 'OPTIONS') {
    corsHeaders.set('Access-Control-Allow-Methods', 'POST, OPTIONS')
    corsHeaders.set(
      'Access-Control-Allow-Headers',
      'Authorization, Content-Type',
    )
    return new Response(null, { status: 204, headers: corsHeaders })
  }

  const expectedSecret =
    deps.apiSecret !== undefined
      ? deps.apiSecret
      : process.env.SARAN_API_SECRET

  if (
    !verifyBearerSecret(request.headers.get('authorization'), expectedSecret)
  ) {
    return jsonResponse({ error: 'Unauthorized' }, 401, corsHeaders)
  }

  let payload: unknown
  try {
    payload = await request.json()
  } catch {
    return jsonResponse({ error: INVALID_SARAN_MESSAGE }, 400, corsHeaders)
  }

  const text = parseSaranText(payload)
  if (text === null) {
    return jsonResponse({ error: INVALID_SARAN_MESSAGE }, 400, corsHeaders)
  }

  const now = deps.now ?? (() => new Date())

  const repo = deps.repo ?? createDrizzleManualSaranRepository()
  const created = await repo.insertManualSaran({
    saran: text,
    createdAt: now(),
  })

  return jsonResponse(
    { id: created.id, saran: created.saran, createdAt: created.createdAt },
    201,
    corsHeaders,
  )
}
