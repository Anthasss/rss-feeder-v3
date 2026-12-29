import '@testing-library/jest-dom/vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Persona } from '@/db/schema'

const mockListPersonasFn = vi.fn()
const mockDeletePersonaFn = vi.fn()
const mockShowErrorToast = vi.fn()

vi.mock('@/components/error-toast', () => ({
  showErrorToast: (message: string, options?: unknown) =>
    mockShowErrorToast(message, options),
}))

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (opts: Record<string, unknown>) => opts,
}))

vi.mock('@/server/personas', () => ({
  listPersonasFn: () => mockListPersonasFn(),
  deletePersonaFn: (args: unknown) => mockDeletePersonaFn(args),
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
    mockDeletePersonaFn.mockReset()
    mockShowErrorToast.mockReset()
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

  it('opens a delete confirmation dialog with description and historical-data notice, and removes the row on confirm', async () => {
    const persona = makePersona({
      id: 42,
      description: 'penulis artikel opini yang tegas dan ringkas',
    })
    mockDeletePersonaFn.mockResolvedValue({ ok: true, id: 42 })

    render(<PersonasPage initialPersonas={[persona]} />)

    fireEvent.click(
      screen.getByRole('button', {
        name: /delete penulis artikel opini yang tegas dan ringkas/i,
      }),
    )

    const dialog = screen.getByRole('dialog', { name: /delete persona/i })
    expect(dialog).toHaveTextContent(
      'penulis artikel opini yang tegas dan ringkas',
    )
    expect(dialog).toHaveTextContent(/future saran generation/i)
    expect(dialog).toHaveTextContent(/existing generated saran/i)
    expect(dialog).toHaveTextContent(/unchanged/i)

    fireEvent.click(
      within(dialog).getByRole('button', { name: /delete persona/i }),
    )

    await waitFor(() => {
      expect(mockDeletePersonaFn).toHaveBeenCalledWith({ data: { id: 42 } })
    })

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: /delete persona/i }),
      ).not.toBeInTheDocument()
    })
    expect(
      screen.queryByText('penulis artikel opini yang tegas dan ringkas'),
    ).not.toBeInTheDocument()
    expect(
      screen.getByText(/no personas in the catalog/i),
    ).toBeInTheDocument()
  })

  it('closes the delete dialog on Cancel, Escape, and backdrop click without deleting', () => {
    const persona = makePersona({
      id: 7,
      description: 'pengamat sosial yang kritis',
    })

    render(<PersonasPage initialPersonas={[persona]} />)

    // Cancel
    fireEvent.click(
      screen.getByRole('button', {
        name: /delete pengamat sosial yang kritis/i,
      }),
    )
    let dialog = screen.getByRole('dialog', { name: /delete persona/i })
    fireEvent.click(within(dialog).getByRole('button', { name: /cancel/i }))
    expect(
      screen.queryByRole('dialog', { name: /delete persona/i }),
    ).not.toBeInTheDocument()

    // Escape
    fireEvent.click(
      screen.getByRole('button', {
        name: /delete pengamat sosial yang kritis/i,
      }),
    )
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(
      screen.queryByRole('dialog', { name: /delete persona/i }),
    ).not.toBeInTheDocument()

    // Backdrop click
    fireEvent.click(
      screen.getByRole('button', {
        name: /delete pengamat sosial yang kritis/i,
      }),
    )
    dialog = screen.getByRole('dialog', { name: /delete persona/i })
    fireEvent.click(dialog.parentElement as HTMLElement)
    expect(
      screen.queryByRole('dialog', { name: /delete persona/i }),
    ).not.toBeInTheDocument()

    expect(mockDeletePersonaFn).not.toHaveBeenCalled()
    expect(screen.getByText('pengamat sosial yang kritis')).toBeInTheDocument()
  })

  it('blocks dismissal on Cancel, Escape, and backdrop click while deletion is in flight', async () => {
    const persona = makePersona({
      id: 9,
      description: 'jurnalis warga yang lugas',
    })
    let resolveDelete!: (value: { ok: true; id: number }) => void
    mockDeletePersonaFn.mockImplementation(
      () =>
        new Promise<{ ok: true; id: number }>((resolve) => {
          resolveDelete = resolve
        }),
    )

    render(<PersonasPage initialPersonas={[persona]} />)

    fireEvent.click(
      screen.getByRole('button', { name: /delete jurnalis warga yang lugas/i }),
    )
    const dialog = screen.getByRole('dialog', { name: /delete persona/i })
    fireEvent.click(
      within(dialog).getByRole('button', { name: /delete persona/i }),
    )

    expect(
      within(dialog).getByRole('button', { name: /deleting/i }),
    ).toBeDisabled()
    expect(
      within(dialog).getByRole('button', { name: /cancel/i }),
    ).toBeDisabled()

    fireEvent.keyDown(window, { key: 'Escape' })
    fireEvent.click(dialog.parentElement as HTMLElement)
    expect(
      screen.getByRole('dialog', { name: /delete persona/i }),
    ).toBeInTheDocument()

    resolveDelete({ ok: true, id: 9 })

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: /delete persona/i }),
      ).not.toBeInTheDocument()
    })
  })

  it('keeps the delete dialog open and surfaces an error toast when deletion fails or Persona is not found', async () => {
    const persona = makePersona({
      id: 55,
      description: 'guru sekolah dasar yang ramah',
    })
    mockDeletePersonaFn.mockRejectedValue(
      new Error('Persona 55 was not found.'),
    )

    render(<PersonasPage initialPersonas={[persona]} />)

    fireEvent.click(
      screen.getByRole('button', {
        name: /delete guru sekolah dasar yang ramah/i,
      }),
    )
    const dialog = screen.getByRole('dialog', { name: /delete persona/i })
    fireEvent.click(
      within(dialog).getByRole('button', { name: /delete persona/i }),
    )

    await waitFor(() => {
      expect(mockShowErrorToast).toHaveBeenCalledWith(
        'Persona 55 was not found.',
        expect.objectContaining({ id: 'delete-persona-error' }),
      )
    })
    expect(
      screen.getByRole('dialog', { name: /delete persona/i }),
    ).toBeInTheDocument()
    expect(
      within(screen.getByRole('table')).getByText(
        'guru sekolah dasar yang ramah',
      ),
    ).toBeInTheDocument()
  })
})
