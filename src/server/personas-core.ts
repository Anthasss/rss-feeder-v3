import { asc } from 'drizzle-orm'
import { getDb, personas, type Persona } from '@/db'

export interface PersonaRepository {
  listPersonas: () => Promise<Persona[]>
}

interface PersonaDeps {
  repo: PersonaRepository
}

export function createDrizzlePersonaRepository(
  db = getDb(),
): PersonaRepository {
  return {
    async listPersonas() {
      return db.select().from(personas).orderBy(asc(personas.id))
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
