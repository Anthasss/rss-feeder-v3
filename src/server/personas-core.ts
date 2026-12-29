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

export class PersonaNotFoundError extends Error {
  readonly statusCode = 404

  constructor(id: number) {
    super(`Persona ${id} was not found.`)
    this.name = 'PersonaNotFoundError'
  }
}

export interface CreatePersonaInput {
  description: string
}

export interface UpdatePersonaInput {
  id: number
  description: string
}

export interface DeletePersonaInput {
  id: number
}

export interface PersonaRepository {
  listPersonas: () => Promise<Persona[]>
  findPersonaById: (id: number) => Promise<Persona | null>
  findPersonaByDescriptionInsensitive: (
    description: string,
  ) => Promise<Persona | null>
  createPersona: (description: string) => Promise<Persona>
  updatePersona: (id: number, description: string) => Promise<Persona | null>
  deletePersona: (id: number) => Promise<boolean>
}

interface PersonaDeps {
  repo: PersonaRepository
}

export function assertPositivePersonaId(id: unknown): number {
  if (typeof id !== 'number' || !Number.isInteger(id) || id <= 0) {
    throw new PersonaValidationError('Persona id must be a positive integer.')
  }
  return id
}

export function assertPersonaDescriptionPayload(data: unknown): string {
  if (
    !data ||
    typeof data !== 'object' ||
    typeof (data as { description?: unknown }).description !== 'string'
  ) {
    throw new PersonaValidationError('Persona description must be a string.')
  }
  return (data as { description: string }).description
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
    async findPersonaById(id) {
      const [row] = await db
        .select()
        .from(personas)
        .where(eq(personas.id, id))
        .limit(1)
      return row ?? null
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
    async updatePersona(id, description) {
      try {
        const [updated] = await db
          .update(personas)
          .set({ description, updatedAt: new Date() })
          .where(eq(personas.id, id))
          .returning()
        return updated ?? null
      } catch (error) {
        if (isUniqueViolation(error)) {
          throw new DuplicatePersonaError(description)
        }
        throw error
      }
    },
    async deletePersona(id) {
      const deleted = await db
        .delete(personas)
        .where(eq(personas.id, id))
        .returning({ id: personas.id })
      return deleted.length > 0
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

/**
 * Updates an existing Persona description after validating the id, trimming
 * whitespace, checking length bounds, and enforcing case-insensitive uniqueness
 * excluding the Persona being edited.
 */
export async function updatePersona(
  input: UpdatePersonaInput,
  deps: PersonaDeps,
): Promise<Persona> {
  const id = assertPositivePersonaId(input.id)
  const errorMessage = validatePersonaDescription(input.description)
  if (errorMessage) {
    throw new PersonaValidationError(errorMessage)
  }

  const current = await deps.repo.findPersonaById(id)
  if (!current) {
    throw new PersonaNotFoundError(id)
  }

  const trimmed = input.description.trim()
  const existing = await deps.repo.findPersonaByDescriptionInsensitive(trimmed)
  if (existing && existing.id !== id) {
    throw new DuplicatePersonaError(trimmed)
  }

  const updated = await deps.repo.updatePersona(id, trimmed)
  if (!updated) {
    throw new PersonaNotFoundError(id)
  }
  return updated
}

/**
 * Deletes a Persona from the catalog. Existing Generated Saran retain their
 * recorded persona text snapshot unchanged.
 */
export async function deletePersona(
  input: DeletePersonaInput,
  deps: PersonaDeps,
): Promise<{ ok: true; id: number }> {
  const id = assertPositivePersonaId(input.id)
  const deleted = await deps.repo.deletePersona(id)
  if (!deleted) {
    throw new PersonaNotFoundError(id)
  }
  return { ok: true, id }
}
