import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Persona } from '@/db/schema'

const mockListPersonasFn = vi.fn()

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (opts: Record<string, unknown>) => opts,
}))

vi.mock('@/server/personas', () => ({
  listPersonasFn: () => mockListPersonasFn(),
}))

import { PersonasPage, Route } from './personas'

function makePersona(overrides: Partial<Persona> = {}): Persona {
  return {
    id: 1,
    description: 'mahasiswa yang santai, pakai bahasa sehari-hari',
    createdAt: new Date('2026-03-01T00:00:00.000Z'),
    updatedAt: new Date('2026-03-02T00:00:00.000Z'),
    ...overrides,
  }
}

describe('PersonasPage', () => {
  beforeEach(() => {
    mockListPersonasFn.mockReset()
  })

  afterEach(() => {
    cleanup()
  })

  it('loads the Persona catalog through listPersonasFn in the route loader', async () => {
    const personas = [
      makePersona({ id: 1 }),
      makePersona({ id: 2, description: 'ibu rumah tangga yang bicara apa adanya' }),
    ]
    mockListPersonasFn.mockResolvedValue(personas)

    const loader = (
      Route as unknown as { loader: (args: unknown) => Promise<unknown> }
    ).loader
    const result = await loader({})

    expect(mockListPersonasFn).toHaveBeenCalledTimes(1)
    expect(result).toEqual({ personas })
  })

  it('displays every Persona description with created and updated timestamps', () => {
    const personas = [
      makePersona({
        id: 1,
        description: 'mahasiswa yang santai, pakai bahasa sehari-hari',
        createdAt: new Date('2026-03-01T00:00:00.000Z'),
        updatedAt: new Date('2026-03-02T01:30:00.000Z'),
      }),
      makePersona({
        id: 2,
        description: 'bapak pedagang kecil, bahasa lugas dan singkat',
        createdAt: new Date('2026-03-03T02:00:00.000Z'),
        updatedAt: new Date('2026-03-04T03:45:00.000Z'),
      }),
    ]

    render(<PersonasPage initialPersonas={personas} />)

    const rows = screen.getAllByRole('row').slice(1)
    expect(rows).toHaveLength(2)

    expect(
      within(rows[0]!).getByText(
        'mahasiswa yang santai, pakai bahasa sehari-hari',
      ),
    ).toBeInTheDocument()
    expect(
      within(rows[0]!).getByText('2026-03-01 08:00 GMT+8'),
    ).toBeInTheDocument()
    expect(
      within(rows[0]!).getByText('2026-03-02 09:30 GMT+8'),
    ).toBeInTheDocument()

    expect(
      within(rows[1]!).getByText(
        'bapak pedagang kecil, bahasa lugas dan singkat',
      ),
    ).toBeInTheDocument()
    expect(
      within(rows[1]!).getByText('2026-03-03 10:00 GMT+8'),
    ).toBeInTheDocument()
    expect(
      within(rows[1]!).getByText('2026-03-04 11:45 GMT+8'),
    ).toBeInTheDocument()
  })

  it('displays an empty state when the Persona catalog is empty', () => {
    render(<PersonasPage initialPersonas={[]} />)

    expect(
      screen.getByText(/no personas yet|no personas in the catalog/i),
    ).toBeInTheDocument()
  })
})
