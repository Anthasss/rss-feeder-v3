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
const mockCreatePersonaFn = vi.fn()
const mockUpdatePersonaFn = vi.fn()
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
  createPersonaFn: (args: unknown) => mockCreatePersonaFn(args),
  updatePersonaFn: (args: unknown) => mockUpdatePersonaFn(args),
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
    mockCreatePersonaFn.mockReset()
    mockUpdatePersonaFn.mockReset()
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

  it('opens the Add Persona dialog, creates a Persona, closes the dialog, and updates the list immediately', async () => {
    const created = makePersona({
      id: 2,
      description: 'guru SD yang sabar dan jelas',
      createdAt: new Date('2026-03-05T00:00:00.000Z'),
      updatedAt: new Date('2026-03-05T00:00:00.000Z'),
    })
    mockCreatePersonaFn.mockResolvedValue(created)

    render(<PersonasPage initialPersonas={[makePersona({ id: 1 })]} />)

    expect(
      screen.queryByRole('dialog', { name: /add persona/i }),
    ).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /add persona/i }))

    const dialog = screen.getByRole('dialog', { name: /add persona/i })
    const input = within(dialog).getByLabelText(/description/i)
    fireEvent.change(input, {
      target: { value: '  guru SD yang sabar dan jelas  ' },
    })
    fireEvent.click(within(dialog).getByRole('button', { name: /add persona/i }))

    await waitFor(() => {
      expect(mockCreatePersonaFn).toHaveBeenCalledWith({
        data: { description: 'guru SD yang sabar dan jelas' },
      })
    })

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: /add persona/i }),
      ).not.toBeInTheDocument()
    })

    expect(
      await screen.findByText('guru SD yang sabar dan jelas'),
    ).toBeInTheDocument()
  })

  it('shows a validation error and keeps the Add Persona dialog open for blank or over-length input', async () => {
    render(<PersonasPage initialPersonas={[]} />)

    fireEvent.click(screen.getByRole('button', { name: /add persona/i }))
    const dialog = screen.getByRole('dialog', { name: /add persona/i })
    const input = within(dialog).getByLabelText(/description/i)
    const submitBtn = within(dialog).getByRole('button', {
      name: /add persona/i,
    })

    fireEvent.change(input, { target: { value: '   ' } })
    fireEvent.click(submitBtn)

    expect(mockCreatePersonaFn).not.toHaveBeenCalled()
    expect(mockShowErrorToast).toHaveBeenCalledWith(
      'Persona description is required.',
      expect.anything(),
    )
    expect(
      screen.getByRole('dialog', { name: /add persona/i }),
    ).toBeInTheDocument()

    fireEvent.change(input, { target: { value: 'a'.repeat(501) } })
    fireEvent.click(submitBtn)

    expect(mockCreatePersonaFn).not.toHaveBeenCalled()
    expect(mockShowErrorToast).toHaveBeenCalledWith(
      'Persona description must be at most 500 characters.',
      expect.anything(),
    )
    expect(
      screen.getByRole('dialog', { name: /add persona/i }),
    ).toBeInTheDocument()
  })

  it('surfaces duplicate or server errors and keeps the Add Persona dialog open', async () => {
    mockCreatePersonaFn.mockRejectedValue(
      new Error('A Persona with description "mahasiswa yang santai" already exists.'),
    )

    render(<PersonasPage initialPersonas={[makePersona({ id: 1 })]} />)

    fireEvent.click(screen.getByRole('button', { name: /add persona/i }))
    const dialog = screen.getByRole('dialog', { name: /add persona/i })
    fireEvent.change(within(dialog).getByLabelText(/description/i), {
      target: { value: 'mahasiswa yang santai' },
    })
    fireEvent.click(within(dialog).getByRole('button', { name: /add persona/i }))

    await waitFor(() => {
      expect(mockShowErrorToast).toHaveBeenCalledWith(
        'A Persona with description "mahasiswa yang santai" already exists.',
        expect.anything(),
      )
    })

    expect(
      screen.getByRole('dialog', { name: /add persona/i }),
    ).toBeInTheDocument()
  })

  it('closes Add Persona dialog on Cancel and Escape without changes', () => {
    render(<PersonasPage initialPersonas={[]} />)

    fireEvent.click(screen.getByRole('button', { name: /add persona/i }))
    let dialog = screen.getByRole('dialog', { name: /add persona/i })
    fireEvent.click(within(dialog).getByRole('button', { name: /cancel/i }))
    expect(
      screen.queryByRole('dialog', { name: /add persona/i }),
    ).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /add persona/i }))
    dialog = screen.getByRole('dialog', { name: /add persona/i })
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(
      screen.queryByRole('dialog', { name: /add persona/i }),
    ).not.toBeInTheDocument()
    expect(mockCreatePersonaFn).not.toHaveBeenCalled()
  })

  it('blocks dialog dismissal while create submission is in flight', async () => {
    let resolveCreate!: (persona: Persona) => void
    mockCreatePersonaFn.mockImplementation(
      () =>
        new Promise<Persona>((resolve) => {
          resolveCreate = resolve
        }),
    )

    render(<PersonasPage initialPersonas={[]} />)

    fireEvent.click(screen.getByRole('button', { name: /add persona/i }))
    const dialog = screen.getByRole('dialog', { name: /add persona/i })
    fireEvent.change(within(dialog).getByLabelText(/description/i), {
      target: { value: 'penulis artikel opini yang tajam' },
    })
    fireEvent.click(within(dialog).getByRole('button', { name: /add persona/i }))

    await waitFor(() => {
      expect(mockCreatePersonaFn).toHaveBeenCalledTimes(1)
    })

    const cancelBtn = within(dialog).getByRole('button', { name: /cancel/i })
    expect(cancelBtn).toBeDisabled()
    fireEvent.click(cancelBtn)
    fireEvent.keyDown(window, { key: 'Escape' })
    if (dialog.parentElement) {
      fireEvent.click(dialog.parentElement)
    }

    expect(
      screen.getByRole('dialog', { name: /add persona/i }),
    ).toBeInTheDocument()

    resolveCreate(
      makePersona({
        id: 5,
        description: 'penulis artikel opini yang tajam',
      }),
    )

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: /add persona/i }),
      ).not.toBeInTheDocument()
    })
    expect(
      await screen.findByText('penulis artikel opini yang tajam'),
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

    fireEvent.click(
      screen.getByRole('button', {
        name: /delete pengamat sosial yang kritis/i,
      }),
    )
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(
      screen.queryByRole('dialog', { name: /delete persona/i }),
    ).not.toBeInTheDocument()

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

  it('opens the Edit Persona dialog pre-filled, saves changes, closes the dialog, and updates the row immediately', async () => {
    const initial = [
      makePersona({
        id: 1,
        description: 'mahasiswa yang santai, pakai bahasa sehari-hari',
      }),
      makePersona({
        id: 2,
        description: 'ibu rumah tangga yang bicara apa adanya',
      }),
    ]
    const updated = makePersona({
      id: 1,
      description: 'mahasiswa tingkat akhir yang santai',
      updatedAt: new Date('2026-03-06T00:00:00.000Z'),
    })
    mockUpdatePersonaFn.mockResolvedValue(updated)

    render(<PersonasPage initialPersonas={initial} />)

    const rows = screen.getAllByRole('row').slice(1)
    fireEvent.click(within(rows[0]!).getByRole('button', { name: /edit/i }))

    const dialog = screen.getByRole('dialog', { name: /edit persona/i })
    const input = within(dialog).getByLabelText(/description/i)
    expect(input).toHaveValue(
      'mahasiswa yang santai, pakai bahasa sehari-hari',
    )

    fireEvent.change(input, {
      target: { value: '  mahasiswa tingkat akhir yang santai  ' },
    })
    fireEvent.click(within(dialog).getByRole('button', { name: /save changes/i }))

    await waitFor(() => {
      expect(mockUpdatePersonaFn).toHaveBeenCalledWith({
        data: {
          id: 1,
          description: 'mahasiswa tingkat akhir yang santai',
        },
      })
    })

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: /edit persona/i }),
      ).not.toBeInTheDocument()
    })

    const updatedRows = screen.getAllByRole('row').slice(1)
    expect(
      within(updatedRows[0]!).getByText('mahasiswa tingkat akhir yang santai'),
    ).toBeInTheDocument()
    expect(
      within(updatedRows[0]!).getByText('2026-03-06 08:00 GMT+8'),
    ).toBeInTheDocument()
    expect(
      within(updatedRows[1]!).getByText(
        'ibu rumah tangga yang bicara apa adanya',
      ),
    ).toBeInTheDocument()
  })

  it('shows validation errors and keeps the Edit Persona dialog open for blank or over-length input', () => {
    render(<PersonasPage initialPersonas={[makePersona({ id: 1 })]} />)

    fireEvent.click(screen.getByRole('button', { name: /edit/i }))
    const dialog = screen.getByRole('dialog', { name: /edit persona/i })
    const input = within(dialog).getByLabelText(/description/i)
    const submitBtn = within(dialog).getByRole('button', {
      name: /save changes/i,
    })

    fireEvent.change(input, { target: { value: '   ' } })
    fireEvent.click(submitBtn)

    expect(mockUpdatePersonaFn).not.toHaveBeenCalled()
    expect(mockShowErrorToast).toHaveBeenCalledWith(
      'Persona description is required.',
      expect.anything(),
    )
    expect(
      screen.getByRole('dialog', { name: /edit persona/i }),
    ).toBeInTheDocument()

    fireEvent.change(input, { target: { value: 'a'.repeat(501) } })
    fireEvent.click(submitBtn)

    expect(mockUpdatePersonaFn).not.toHaveBeenCalled()
    expect(mockShowErrorToast).toHaveBeenCalledWith(
      'Persona description must be at most 500 characters.',
      expect.anything(),
    )
    expect(
      screen.getByRole('dialog', { name: /edit persona/i }),
    ).toBeInTheDocument()
  })

  it('surfaces duplicate, not-found, and server errors and keeps the Edit Persona dialog open', async () => {
    mockUpdatePersonaFn
      .mockRejectedValueOnce(
        new Error('A Persona with description "ibu rumah tangga" already exists.'),
      )
      .mockRejectedValueOnce(new Error('Persona 1 was not found.'))
      .mockRejectedValueOnce(new Error('Database unavailable.'))

    render(<PersonasPage initialPersonas={[makePersona({ id: 1 })]} />)

    fireEvent.click(screen.getByRole('button', { name: /edit/i }))
    const dialog = screen.getByRole('dialog', { name: /edit persona/i })
    const input = within(dialog).getByLabelText(/description/i)
    const submitBtn = within(dialog).getByRole('button', {
      name: /save changes/i,
    })

    fireEvent.change(input, { target: { value: 'ibu rumah tangga' } })
    fireEvent.click(submitBtn)

    await waitFor(() => {
      expect(mockShowErrorToast).toHaveBeenCalledWith(
        'A Persona with description "ibu rumah tangga" already exists.',
        expect.anything(),
      )
    })
    expect(
      screen.getByRole('dialog', { name: /edit persona/i }),
    ).toBeInTheDocument()

    fireEvent.click(submitBtn)

    await waitFor(() => {
      expect(mockShowErrorToast).toHaveBeenCalledWith(
        'Persona 1 was not found.',
        expect.anything(),
      )
    })
    expect(
      screen.getByRole('dialog', { name: /edit persona/i }),
    ).toBeInTheDocument()

    fireEvent.click(submitBtn)

    await waitFor(() => {
      expect(mockShowErrorToast).toHaveBeenCalledWith(
        'Database unavailable.',
        expect.anything(),
      )
    })
    expect(
      screen.getByRole('dialog', { name: /edit persona/i }),
    ).toBeInTheDocument()
  })

  it('closes Edit Persona dialog on Cancel and Escape without changes', () => {
    render(<PersonasPage initialPersonas={[makePersona({ id: 1 })]} />)

    fireEvent.click(screen.getByRole('button', { name: /edit/i }))
    let dialog = screen.getByRole('dialog', { name: /edit persona/i })
    fireEvent.change(within(dialog).getByLabelText(/description/i), {
      target: { value: 'edited text that should be discarded' },
    })
    fireEvent.click(within(dialog).getByRole('button', { name: /cancel/i }))
    expect(
      screen.queryByRole('dialog', { name: /edit persona/i }),
    ).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /edit/i }))
    dialog = screen.getByRole('dialog', { name: /edit persona/i })
    expect(within(dialog).getByLabelText(/description/i)).toHaveValue(
      'mahasiswa yang santai, pakai bahasa sehari-hari',
    )
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(
      screen.queryByRole('dialog', { name: /edit persona/i }),
    ).not.toBeInTheDocument()
    expect(mockUpdatePersonaFn).not.toHaveBeenCalled()
  })

  it('blocks Edit Persona dialog dismissal while update submission is in flight', async () => {
    let resolveUpdate!: (persona: Persona) => void
    mockUpdatePersonaFn.mockImplementation(
      () =>
        new Promise<Persona>((resolve) => {
          resolveUpdate = resolve
        }),
    )

    render(<PersonasPage initialPersonas={[makePersona({ id: 1 })]} />)

    fireEvent.click(screen.getByRole('button', { name: /edit/i }))
    const dialog = screen.getByRole('dialog', { name: /edit persona/i })
    fireEvent.change(within(dialog).getByLabelText(/description/i), {
      target: { value: 'penulis artikel opini yang tajam' },
    })
    fireEvent.click(within(dialog).getByRole('button', { name: /save changes/i }))

    await waitFor(() => {
      expect(mockUpdatePersonaFn).toHaveBeenCalledTimes(1)
    })

    const cancelBtn = within(dialog).getByRole('button', { name: /cancel/i })
    expect(cancelBtn).toBeDisabled()
    fireEvent.click(cancelBtn)
    fireEvent.keyDown(window, { key: 'Escape' })
    if (dialog.parentElement) {
      fireEvent.click(dialog.parentElement)
    }

    expect(
      screen.getByRole('dialog', { name: /edit persona/i }),
    ).toBeInTheDocument()

    resolveUpdate(
      makePersona({
        id: 1,
        description: 'penulis artikel opini yang tajam',
      }),
    )

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: /edit persona/i }),
      ).not.toBeInTheDocument()
    })
    expect(
      await screen.findByText('penulis artikel opini yang tajam'),
    ).toBeInTheDocument()
  })
})
