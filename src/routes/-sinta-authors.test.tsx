import '@testing-library/jest-dom/vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ListSintaAuthorsResult, SintaImport } from '@/server/sinta-authors-core'

const mockListSintaAuthorsFn = vi.fn()
const mockGetLastImportFn = vi.fn()
const mockGetLastPublicationImportFn = vi.fn()
const mockShowErrorToast = vi.fn()

vi.mock('@/components/error-toast', () => ({
  showErrorToast: (message: string, options?: unknown) =>
    mockShowErrorToast(message, options),
}))

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (opts: Record<string, unknown>) => opts,
}))

vi.mock('@/server/sinta-authors', () => ({
  listSintaAuthorsFn: (opts?: { data?: unknown }) =>
    mockListSintaAuthorsFn(opts?.data),
  getLastImportFn: () => mockGetLastImportFn(),
  getLastPublicationImportFn: () => mockGetLastPublicationImportFn(),
  importSintaAuthorsFn: vi.fn(),
  importSintaPublicationsFn: vi.fn(),
}))

import { SintaAuthorsPage } from './sinta-authors'
import type { SintaAuthor } from '@/db'

function makeSintaAuthor(
  overrides: Partial<SintaAuthor> = {},
): SintaAuthor {
  return {
    id: 1,
    name: 'John Doe',
    department: 'Computer Science',
    sintaId: 1001,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  }
}

function makeSintaImport(
  overrides: Partial<SintaImport> = {},
): SintaImport {
  return {
    id: 1,
    rowCount: 25,
    status: 'success',
    errorMessage: null,
    importedAt: new Date('2026-03-15T10:30:00.000Z'),
    ...overrides,
  }
}

function makeAuthorsResult(
  items: SintaAuthor[],
  overrides: Partial<ListSintaAuthorsResult> = {},
): ListSintaAuthorsResult {
  return {
    items,
    totalCount: items.length,
    page: 1,
    pageSize: 25,
    totalPages: items.length === 0 ? 0 : 1,
    ...overrides,
  }
}

describe('SintaAuthorsPage', () => {
  beforeEach(() => {
    mockListSintaAuthorsFn.mockReset()
    mockGetLastImportFn.mockReset()
    mockGetLastPublicationImportFn.mockReset()
  })

  afterEach(() => {
    cleanup()
  })

  it('displays authors in a table with Name, Department, and SINTA ID columns', () => {
    const initialAuthors = makeAuthorsResult([
      makeSintaAuthor({
        id: 1,
        name: 'John Doe',
        department: 'Computer Science',
        sintaId: 1001,
      }),
      makeSintaAuthor({
        id: 2,
        name: 'Jane Smith',
        department: 'Mathematics',
        sintaId: 1002,
      }),
    ])
    const lastImport = makeSintaImport()

    render(
      <SintaAuthorsPage
        initialAuthors={initialAuthors}
        lastImport={lastImport}
        lastPublicationImport={null}
      />,
    )

    const table = screen.getByRole('table')
    expect(table).toBeInTheDocument()

    const rows = table.querySelectorAll('tbody tr')
    // 2 data rows
    expect(rows).toHaveLength(2)

    // Check first row
    const firstRow = rows[0]
    expect(firstRow.querySelector('td:nth-child(1)')?.textContent).toBe('John Doe')
    expect(firstRow.querySelector('td:nth-child(2)')?.textContent).toBe('Computer Science')
    expect(firstRow.querySelector('td:nth-child(3)')?.textContent).toBe('1001')

    // Check second row
    const secondRow = rows[1]
    expect(secondRow.querySelector('td:nth-child(1)')?.textContent).toBe('Jane Smith')
    expect(secondRow.querySelector('td:nth-child(2)')?.textContent).toBe('Mathematics')
    expect(secondRow.querySelector('td:nth-child(3)')?.textContent).toBe('1002')
  })

  it('displays an empty state when no authors match', () => {
    const initialAuthors = makeAuthorsResult([])
    const lastImport = makeSintaImport()

    render(
      <SintaAuthorsPage
        initialAuthors={initialAuthors}
        lastImport={lastImport}
        lastPublicationImport={null}
      />,
    )

    expect(
      screen.getByText(/no authors found matching the current filters/i),
    ).toBeInTheDocument()
  })

  it('does not display last import metadata in the page (moved to dialogs)', () => {
    const initialAuthors = makeAuthorsResult([
      makeSintaAuthor({ name: 'Test Author', sintaId: 1001 }),
    ])
    const lastImport = makeSintaImport({
      rowCount: 25,
      importedAt: new Date('2026-03-15T10:30:00.000Z'),
    })

    render(
      <SintaAuthorsPage
        initialAuthors={initialAuthors}
        lastImport={lastImport}
        lastPublicationImport={null}
      />,
    )

    // Last import should NOT be displayed in the page anymore
    expect(screen.queryByText(/last imported:/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/25 rows/)).not.toBeInTheDocument()
  })

  it('searches authors by name via form submit', async () => {
    const initialAuthors = makeAuthorsResult([
      makeSintaAuthor({ name: 'Initial Author', sintaId: 1001 }),
    ])
    const lastImport = makeSintaImport()

    const searchedAuthors = makeAuthorsResult([
      makeSintaAuthor({ name: 'John Doe', sintaId: 2001 }),
      makeSintaAuthor({ name: 'John Smith', sintaId: 2002 }),
    ])
    mockListSintaAuthorsFn.mockResolvedValue(searchedAuthors)

    render(
      <SintaAuthorsPage
        initialAuthors={initialAuthors}
        lastImport={lastImport}
        lastPublicationImport={null}
      />,
    )

    const searchBox = screen.getByLabelText(/search author name/i)
    fireEvent.change(searchBox, { target: { value: 'John' } })
    fireEvent.click(screen.getByRole('button', { name: /^search$/i }))

    await waitFor(() => {
      expect(mockListSintaAuthorsFn).toHaveBeenCalledWith({
        query: 'John',
        department: undefined,
        sortBy: 'name',
        sortOrder: 'asc',
        page: 1,
        pageSize: 25,
      })
    })

    expect(await screen.findByText('John Doe')).toBeInTheDocument()
    expect(await screen.findByText('John Smith')).toBeInTheDocument()
  })

  it('filters authors by department', async () => {
    const initialAuthors = makeAuthorsResult([
      makeSintaAuthor({ name: 'Author A', department: 'Computer Science', sintaId: 1001 }),
      makeSintaAuthor({ name: 'Author B', department: 'Mathematics', sintaId: 1002 }),
    ])
    const lastImport = makeSintaImport()

    const filteredAuthors = makeAuthorsResult([
      makeSintaAuthor({ name: 'Author B', department: 'Mathematics', sintaId: 1002 }),
    ])
    mockListSintaAuthorsFn.mockResolvedValue(filteredAuthors)

    render(
      <SintaAuthorsPage
        initialAuthors={initialAuthors}
        lastImport={lastImport}
        lastPublicationImport={null}
      />,
    )

    fireEvent.change(screen.getByLabelText(/department/i), {
      target: { value: 'Mathematics' },
    })

    await waitFor(() => {
      expect(mockListSintaAuthorsFn).toHaveBeenCalledWith({
        query: undefined,
        department: 'Mathematics',
        sortBy: 'name',
        sortOrder: 'asc',
        page: 1,
        pageSize: 25,
      })
    })

    expect(await screen.findByText('Author B')).toBeInTheDocument()
    expect(screen.queryByText('Author A')).not.toBeInTheDocument()
  })

  it('sorts authors by name, department, and SINTA ID', async () => {
    const initialAuthors = makeAuthorsResult([
      makeSintaAuthor({ name: 'Z Author', department: 'A Dept', sintaId: 3000 }),
      makeSintaAuthor({ name: 'A Author', department: 'Z Dept', sintaId: 1000 }),
    ])
    const lastImport = makeSintaImport()

    const sortedByName = makeAuthorsResult([
      makeSintaAuthor({ name: 'A Author', department: 'Z Dept', sintaId: 1000 }),
      makeSintaAuthor({ name: 'Z Author', department: 'A Dept', sintaId: 3000 }),
    ])
    const sortedByDept = makeAuthorsResult([
      makeSintaAuthor({ name: 'Z Author', department: 'A Dept', sintaId: 3000 }),
      makeSintaAuthor({ name: 'A Author', department: 'Z Dept', sintaId: 1000 }),
    ])
    const sortedBySintaId = makeAuthorsResult([
      makeSintaAuthor({ name: 'Z Author', department: 'A Dept', sintaId: 3000 }),
      makeSintaAuthor({ name: 'A Author', department: 'Z Dept', sintaId: 1000 }),
    ])

    mockListSintaAuthorsFn
      .mockResolvedValueOnce(sortedByName)
      .mockResolvedValueOnce(sortedByDept)
      .mockResolvedValueOnce(sortedBySintaId)

    render(
      <SintaAuthorsPage
        initialAuthors={initialAuthors}
        lastImport={lastImport}
        lastPublicationImport={null}
      />,
    )

    // Sort by name (default)
    fireEvent.change(screen.getByLabelText(/sort by/i), {
      target: { value: 'name' },
    })

    await waitFor(() => {
      expect(mockListSintaAuthorsFn).toHaveBeenCalledWith(
        expect.objectContaining({ sortBy: 'name', sortOrder: 'asc' }),
      )
    })

    // Sort by department
    fireEvent.change(screen.getByLabelText(/sort by/i), {
      target: { value: 'department' },
    })

    await waitFor(() => {
      expect(mockListSintaAuthorsFn).toHaveBeenCalledWith(
        expect.objectContaining({ sortBy: 'department', sortOrder: 'asc' }),
      )
    })

    // Sort by SINTA ID
    fireEvent.change(screen.getByLabelText(/sort by/i), {
      target: { value: 'sinta_id' },
    })

    await waitFor(() => {
      expect(mockListSintaAuthorsFn).toHaveBeenCalledWith(
        expect.objectContaining({ sortBy: 'sinta_id', sortOrder: 'asc' }),
      )
    })
  })

  it('changes sort order', async () => {
    const initialAuthors = makeAuthorsResult([
      makeSintaAuthor({ name: 'A Author', sintaId: 1000 }),
      makeSintaAuthor({ name: 'Z Author', sintaId: 3000 }),
    ])
    const lastImport = makeSintaImport()

    const descendingAuthors = makeAuthorsResult([
      makeSintaAuthor({ name: 'Z Author', sintaId: 3000 }),
      makeSintaAuthor({ name: 'A Author', sintaId: 1000 }),
    ])
    mockListSintaAuthorsFn.mockResolvedValue(descendingAuthors)

    render(
      <SintaAuthorsPage
        initialAuthors={initialAuthors}
        lastImport={lastImport}
        lastPublicationImport={null}
      />,
    )

    fireEvent.change(screen.getByLabelText(/sort order/i), {
      target: { value: 'desc' },
    })

    await waitFor(() => {
      expect(mockListSintaAuthorsFn).toHaveBeenCalledWith(
        expect.objectContaining({ sortOrder: 'desc' }),
      )
    })
  })

  it('paginates authors while preserving active filters', async () => {
    const page1Filtered = makeAuthorsResult(
      [makeSintaAuthor({ id: 30, name: 'Page 1 Author', sintaId: 3000 })],
      { totalCount: 52, page: 1, pageSize: 25, totalPages: 3 },
    )
    const page2Filtered = makeAuthorsResult(
      [makeSintaAuthor({ id: 31, name: 'Page 2 Author', sintaId: 3100 })],
      { totalCount: 52, page: 2, pageSize: 25, totalPages: 3 },
    )

    mockListSintaAuthorsFn
      .mockResolvedValueOnce(page1Filtered)
      .mockResolvedValueOnce(page2Filtered)
      .mockResolvedValueOnce(page1Filtered)

    const initialAuthors = makeAuthorsResult(
      [makeSintaAuthor({ id: 1, name: 'Initial Author', sintaId: 1000 })],
      { totalCount: 60, page: 1, pageSize: 25, totalPages: 3 },
    )
    const lastImport = makeSintaImport()

    render(
      <SintaAuthorsPage
        initialAuthors={initialAuthors}
        lastImport={lastImport}
        lastPublicationImport={null}
      />,
    )

    // Apply a search filter
    fireEvent.change(screen.getByLabelText(/search author name/i), {
      target: { value: 'test' },
    })
    fireEvent.click(screen.getByRole('button', { name: /^search$/i }))

    await waitFor(() => {
      expect(screen.getByText('Page 1 Author')).toBeInTheDocument()
    })

    const prevButton = screen.getByRole('button', { name: /previous/i })
    const nextButton = screen.getByRole('button', { name: /next/i })
    expect(prevButton).toBeDisabled()
    expect(nextButton).toBeEnabled()
    expect(screen.getByText(/page 1 of 3/i)).toBeInTheDocument()

    fireEvent.click(nextButton)

    await waitFor(() => {
      expect(mockListSintaAuthorsFn).toHaveBeenCalledWith(
        expect.objectContaining({ page: 2 }),
      )
    })
    expect(screen.getByText('Page 2 Author')).toBeInTheDocument()
    expect(screen.getByText(/page 2 of 3/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /previous/i })).toBeEnabled()

    fireEvent.click(screen.getByRole('button', { name: /previous/i }))

    await waitFor(() => {
      expect(mockListSintaAuthorsFn).toHaveBeenCalledWith(
        expect.objectContaining({ page: 1 }),
      )
    })
  })

  it('shows Clear filters button when filters are active and resets on click', async () => {
    const initialAuthors = makeAuthorsResult([
      makeSintaAuthor({ name: 'Initial Author', sintaId: 1000 }),
    ])
    const lastImport = makeSintaImport()

    const filteredAuthors = makeAuthorsResult([
      makeSintaAuthor({ name: 'Filtered Author', sintaId: 2000 }),
    ])
    mockListSintaAuthorsFn
      .mockResolvedValueOnce(filteredAuthors)
      .mockResolvedValueOnce(initialAuthors)

    render(
      <SintaAuthorsPage
        initialAuthors={initialAuthors}
        lastImport={lastImport}
        lastPublicationImport={null}
      />,
    )

    expect(
      screen.queryByRole('button', { name: /clear filters/i }),
    ).not.toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(/search author name/i), {
      target: { value: 'test' },
    })
    fireEvent.click(screen.getByRole('button', { name: /^search$/i }))

    const clearButton = await screen.findByRole('button', {
      name: /clear filters/i,
    })
    expect(clearButton).toBeInTheDocument()

    fireEvent.click(clearButton)

    await waitFor(() => {
      expect(mockListSintaAuthorsFn).toHaveBeenLastCalledWith({
        query: undefined,
        department: undefined,
        sortBy: 'name',
        sortOrder: 'asc',
        page: 1,
        pageSize: 25,
      })
    })
    expect(
      screen.queryByRole('button', { name: /clear filters/i }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByLabelText(/search author name/i),
    ).toHaveValue('')
  })

  it('shows loading state while fetching', async () => {
    const initialAuthors = makeAuthorsResult([
      makeSintaAuthor({ name: 'Initial Author', sintaId: 1000 }),
    ])
    const lastImport = makeSintaImport()

    let resolveFn: (value: ListSintaAuthorsResult) => void
    const pendingPromise = new Promise<ListSintaAuthorsResult>((resolve) => {
      resolveFn = resolve
    })
    mockListSintaAuthorsFn.mockReturnValue(pendingPromise)

    const filteredAuthors = makeAuthorsResult([
      makeSintaAuthor({ name: 'Filtered Author', sintaId: 2000 }),
    ])

    render(
      <SintaAuthorsPage
        initialAuthors={initialAuthors}
        lastImport={lastImport}
        lastPublicationImport={null}
      />,
    )

    fireEvent.change(screen.getByLabelText(/search author name/i), {
      target: { value: 'test' },
    })
    fireEvent.click(screen.getByRole('button', { name: /^search$/i }))

    expect(
      screen.getByRole('status', { name: /loading authors/i }),
    ).toBeInTheDocument()

    resolveFn!(filteredAuthors)
    await waitFor(() => {
      expect(screen.getByText('Filtered Author')).toBeInTheDocument()
    })
  })

  it('shows error state on load failure', async () => {
    const initialAuthors = makeAuthorsResult([
      makeSintaAuthor({ name: 'Initial Author', sintaId: 1000 }),
    ])
    const lastImport = makeSintaImport()

    mockListSintaAuthorsFn.mockRejectedValue(new Error('Network error'))

    render(
      <SintaAuthorsPage
        initialAuthors={initialAuthors}
        lastImport={lastImport}
        lastPublicationImport={null}
      />,
    )

    fireEvent.change(screen.getByLabelText(/search author name/i), {
      target: { value: 'test' },
    })
    fireEvent.click(screen.getByRole('button', { name: /^search$/i }))

    await waitFor(() => {
      expect(mockShowErrorToast).toHaveBeenCalledWith(
        expect.stringMatching(/network error/i),
        expect.objectContaining({ id: 'sinta-authors-load-error' }),
      )
    })
  })
})