import { describe, expect, it } from 'vitest'
import type { Persona } from '@/db/schema'
import {
  DuplicatePersonaError,
  PersonaNotFoundError,
  PersonaValidationError,
  createPersona,
  deletePersona,
  listPersonas,
  type PersonaRepository,
} from './personas-core'

function createInMemoryPersonaRepo(initial: Persona[] = []): PersonaRepository {
  const store = new Map<number, Persona>(initial.map((p) => [p.id, { ...p }]))
  let nextId = Math.max(0, ...initial.map((p) => p.id)) + 1

  return {
    async listPersonas() {
      return [...store.values()]
        .sort((a, b) => a.id - b.id)
        .map((p) => ({ ...p }))
    },
    async findPersonaByDescriptionInsensitive(description) {
      const target = description.toLowerCase()
      for (const persona of store.values()) {
        if (persona.description.toLowerCase() === target) {
          return { ...persona }
        }
      }
      return null
    },
    async createPersona(description) {
      const now = new Date('2026-03-10T00:00:00.000Z')
      const created: Persona = {
        id: nextId++,
        description,
        createdAt: now,
        updatedAt: now,
      }
      store.set(created.id, created)
      return { ...created }
    },
    async deletePersona(id: number) {
      return store.delete(id)
    },
  }
}

function makePersona(id: number, description: string): Persona {
  const timestamp = new Date('2026-03-01T00:00:00.000Z')
  return {
    id,
    description,
    createdAt: timestamp,
    updatedAt: timestamp,
  }
}

describe('Persona catalog core', () => {
  it('lists Personas in stable ascending id order with descriptions and timestamps', async () => {
    const repo = createInMemoryPersonaRepo([
      makePersona(14, 'orang tua murid yang khawatir dan berharap ada perbaikan'),
      makePersona(1, 'mahasiswa yang santai'),
      makePersona(2, 'ibu rumah tangga yang bicara apa adanya'),
    ])

    const personas = await listPersonas({ repo })

    expect(personas).toEqual([
      makePersona(1, 'mahasiswa yang santai'),
      makePersona(2, 'ibu rumah tangga yang bicara apa adanya'),
      makePersona(14, 'orang tua murid yang khawatir dan berharap ada perbaikan'),
    ])
    expect(personas[0]?.createdAt).toBeInstanceOf(Date)
    expect(personas[0]?.updatedAt).toBeInstanceOf(Date)
  })

  it('returns an empty list when the catalog has no Personas', async () => {
    const repo = createInMemoryPersonaRepo()
    expect(await listPersonas({ repo })).toEqual([])
  })

  it('creates a Persona with leading and trailing whitespace trimmed', async () => {
    const repo = createInMemoryPersonaRepo([
      makePersona(1, 'mahasiswa yang santai'),
    ])

    const created = await createPersona(
      { description: '  guru SD yang sabar dan jelas  ' },
      { repo },
    )

    expect(created.id).toBe(2)
    expect(created.description).toBe('guru SD yang sabar dan jelas')
    expect(await listPersonas({ repo })).toHaveLength(2)
  })

  it('rejects empty or whitespace-only descriptions on create', async () => {
    const repo = createInMemoryPersonaRepo()

    await expect(
      createPersona({ description: '' }, { repo }),
    ).rejects.toThrow(PersonaValidationError)

    await expect(
      createPersona({ description: '   \n\t  ' }, { repo }),
    ).rejects.toThrow(PersonaValidationError)
  })

  it('rejects descriptions longer than 500 characters after trimming on create', async () => {
    const repo = createInMemoryPersonaRepo()
    const exactMax = 'a'.repeat(500)
    const created = await createPersona({ description: `  ${exactMax}  ` }, { repo })
    expect(created.description).toHaveLength(500)

    const tooLong = 'b'.repeat(501)
    await expect(
      createPersona({ description: tooLong }, { repo }),
    ).rejects.toThrow(PersonaValidationError)
  })

  it('rejects duplicate descriptions case-insensitively on create', async () => {
    const repo = createInMemoryPersonaRepo([
      makePersona(1, 'Mahasiswa yang Santai'),
    ])

    await expect(
      createPersona({ description: '  mahasiswa yang santai  ' }, { repo }),
    ).rejects.toThrow(DuplicatePersonaError)
  })

  it('deletes an existing Persona and removes it from subsequent listings', async () => {
    const repo = createInMemoryPersonaRepo([
      makePersona(1, 'mahasiswa yang santai'),
      makePersona(2, 'ibu rumah tangga yang bicara apa adanya'),
    ])

    const result = await deletePersona({ id: 1 }, { repo })

    expect(result).toEqual({ ok: true, id: 1 })
    expect(await listPersonas({ repo })).toEqual([
      makePersona(2, 'ibu rumah tangga yang bicara apa adanya'),
    ])
  })

  it('throws PersonaNotFoundError (404) when deleting a missing or stale Persona id', async () => {
    const repo = createInMemoryPersonaRepo([
      makePersona(1, 'mahasiswa yang santai'),
    ])

    await expect(deletePersona({ id: 99 }, { repo })).rejects.toMatchObject({
      name: 'PersonaNotFoundError',
      statusCode: 404,
    })
    await expect(deletePersona({ id: 99 }, { repo })).rejects.toBeInstanceOf(
      PersonaNotFoundError,
    )
  })

  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    'throws PersonaValidationError (400) for invalid Persona id %s',
    async (invalidId) => {
      const repo = createInMemoryPersonaRepo([
        makePersona(1, 'mahasiswa yang santai'),
      ])

      await expect(
        deletePersona({ id: invalidId }, { repo }),
      ).rejects.toBeInstanceOf(PersonaValidationError)
      await expect(
        deletePersona({ id: invalidId }, { repo }),
      ).rejects.toMatchObject({
        name: 'PersonaValidationError',
        statusCode: 400,
      })
    },
  )

  it('sets HTTP-compatible statusCode on validation, duplicate, and not-found errors', () => {
    const validationErr = new PersonaValidationError('Invalid description.')
    const duplicateErr = new DuplicatePersonaError('mahasiswa yang santai')
    const notFoundErr = new PersonaNotFoundError(99)

    expect(validationErr.statusCode).toBe(400)
    expect(duplicateErr.statusCode).toBe(409)
    expect(notFoundErr.statusCode).toBe(404)
  })
})
