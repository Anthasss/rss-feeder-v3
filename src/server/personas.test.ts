import { describe, expect, it } from 'vitest'
import type { Persona } from '@/db/schema'
import {
  deletePersona,
  listPersonas,
  PersonaNotFoundError,
  PersonaValidationError,
  type PersonaRepository,
} from './personas-core'

function createInMemoryPersonaRepo(initial: Persona[] = []): PersonaRepository {
  const store = new Map<number, Persona>(initial.map((p) => [p.id, { ...p }]))

  return {
    async listPersonas() {
      return [...store.values()]
        .sort((a, b) => a.id - b.id)
        .map((p) => ({ ...p }))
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
      status: 404,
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
        status: 400,
      })
    },
  )
})
