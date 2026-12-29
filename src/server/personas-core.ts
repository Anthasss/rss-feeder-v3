import { asc, eq } from 'drizzle-orm'
import { getDb, personas, type Persona } from '@/db'

export interface DeletePersonaInput {
  id: number
}

export interface PersonaRepository {
  listPersonas: () => Promise<Persona[]>
  deletePersona: (id: number) => Promise<boolean>
}

interface PersonaDeps {
  repo: PersonaRepository
}

export class PersonaValidationError extends Error {
  readonly status = 400

  constructor(message: string) {
    super(message)
    this.name = 'PersonaValidationError'
  }
}

export class PersonaNotFoundError extends Error {
  readonly status = 404

  constructor(id: number) {
    super(`Persona ${id} was not found.`)
    this.name = 'PersonaNotFoundError'
  }
}

function assertPositivePersonaId(id: number): number {
  if (typeof id !== 'number' || !Number.isInteger(id) || id <= 0) {
    throw new PersonaValidationError('Persona id must be a positive integer.')
  }
  return id
}

export function createDrizzlePersonaRepository(
  db = getDb(),
): PersonaRepository {
  return {
    async listPersonas() {
      return db.select().from(personas).orderBy(asc(personas.id))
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
export async function listPersonas(
  deps: PersonaDeps,
): Promise<Persona[]> {
  return deps.repo.listPersonas()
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
