import { asc, eq, sql } from 'drizzle-orm'
import { getDb, personas, type Persona } from '@/db'
import {
  PersonaValidationError,
  validatePersonaDescription,
} from '@/lib/persona-errors'

export { PersonaValidationError }

export class DuplicatePersonaError extends Error {
  readonly statusCode = 409

  constructor(description: string) {
    super(`A Persona with description "${description}" already exists.`)
    this.name = 'DuplicatePersonaError'
  }
}

export interface CreatePersonaInput {
  description: string
}

export interface PersonaRepository {
  listPersonas: () => Promise<Persona[]>
  findPersonaByDescriptionInsensitive: (
    description: string,
  ) => Promise<Persona | null>
  createPersona: (description: string) => Promise<Persona>
}

interface PersonaDeps {
  repo: PersonaRepository
}

function isUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const record = error as { code?: unknown; cause?: unknown }
  if (record.code === '23505') return true
  if (record.cause && typeof record.cause === 'object') {
    return (record.cause as { code?: unknown }).code === '23505'
  }
  return false
}

export function createDrizzlePersonaRepository(
  db = getDb(),
): PersonaRepository {
  return {
    async listPersonas() {
      return db.select().from(personas).orderBy(asc(personas.id))
    },
    async findPersonaByDescriptionInsensitive(description) {
      const [row] = await db
        .select()
        .from(personas)
        .where(eq(sql`lower(${personas.description})`, description.toLowerCase()))
        .limit(1)
      return row ?? null
    },
    async createPersona(description) {
      try {
        const [created] = await db
          .insert(personas)
          .values({ description })
          .returning()
        return created
      } catch (error) {
        if (isUniqueViolation(error)) {
          throw new DuplicatePersonaError(description)
        }
        throw error
      }
    },
  }
}

/**
 * Returns the Persona catalog in stable ascending-id order, preserving the
 * seeded order of the 14 original styles.
 */
export async function listPersonas(deps: PersonaDeps): Promise<Persona[]> {
  return deps.repo.listPersonas()
}

/**
 * Creates a new Persona after trimming whitespace, validating length bounds,
 * and checking case-insensitive uniqueness against existing rows.
 */
export async function createPersona(
  input: CreatePersonaInput,
  deps: PersonaDeps,
): Promise<Persona> {
  const errorMessage = validatePersonaDescription(input.description)
  if (errorMessage) {
    throw new PersonaValidationError(errorMessage)
  }

  const trimmed = input.description.trim()
  const existing = await deps.repo.findPersonaByDescriptionInsensitive(trimmed)
  if (existing) {
    throw new DuplicatePersonaError(trimmed)
  }

  return deps.repo.createPersona(trimmed)
}
