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
})
