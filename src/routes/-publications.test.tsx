import '@testing-library/jest-dom/vitest'
import { useState } from 'react'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { TitleLanguage } from '@/lib/publication-title'
import type {
  ListAllSintaPublicationsResult,
  SintaPublication,
} from '@/server/sinta-authors-core'

const mockListAllSintaPublicationsFn = vi.fn()
const mockGetSintaPublicationFilterOptionsFn = vi.fn()
const mockShowErrorToast = vi.fn()

vi.mock('@/components/error-toast', () => ({
  showErrorToast: (message: string, options?: unknown) =>
    mockShowErrorToast(message, options),
}))

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (opts: Record<string, unknown>) => opts,
}))

vi.mock('@/server/sinta-authors', () => ({
  listAllSintaPublicationsFn: (opts?: { data?: unknown }) =>
    mockListAllSintaPublicationsFn(opts?.data),
  getSintaPublicationFilterOptionsFn: () =>
    mockGetSintaPublicationFilterOptionsFn(),
}))

import {
  defaultPublicationsFilters,
  type PublicationsFilterState,
} from '@/components/publications/publications-filter-bar'
import {
  PublicationsPage,
  normalizePublicationsSearch,
  parsePublicationsSearch,
  Route,
} from './publications'

function makePublication(
  overrides: Partial<SintaPublication> = {},
): SintaPublication {
  return {
    id: 1,
    authorId: 1,
    sintaId: 1001,
    authorName: 'John Doe',
    department: 'Computer Science',
    source: 'Google Scholar',
    title: 'Original Title',
    titleIndonesian: null,
    titleEnglish: null,
    year: 2020,
    venue: 'Journal of Testing',
    cited: '12',
    quartile: 'Q1',
    url: 'https://example.com/publication/1',
    meta: null,
    page: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    ...overrides,
  }
}

function makePublicationsResult(
  items: SintaPublication[],
  overrides: Partial<ListAllSintaPublicationsResult> = {},
): ListAllSintaPublicationsResult {
  return {
    items,
    totalCount: items.length,
    page: 1,
    pageSize: 25,
    totalPages: items.length === 0 ? 0 : 1,
    ...overrides,
  }
}

describe('PublicationsPage', () => {
  beforeEach(() => {
    mockListAllSintaPublicationsFn.mockReset()
    mockShowErrorToast.mockReset()
  })

  afterEach(() => {
    cleanup()
  })

  it('renders publication rows with the agreed columns and links titles that have a URL', () => {
    const initialPublications = makePublicationsResult([
      makePublication({
        id: 1,
        title: 'Linked Title',
        authorName: 'John Doe',
        department: 'Computer Science',
        year: 2020,
        venue: 'Journal of Testing',
        quartile: 'Q1',
        cited: '12',
        url: 'https://example.com/publication/1',
      }),
      makePublication({
        id: 2,
        title: 'Plain Title',
        authorName: 'Jane Smith',
        url: null,
      }),
    ])

    render(<PublicationsPage initialPublications={initialPublications} />)

    const table = screen.getByRole('table')
    expect(table).toBeInTheDocument()

    const headers = [...table.querySelectorAll('thead th')].map((th) =>
      th.textContent?.trim(),
    )
    expect(headers).toEqual([
      'Title',
      'Author',
      'Department',
      'Year',
      'Venue',
      'Quartile',
      'Citations',
    ])

    const rows = table.querySelectorAll('tbody tr')
    expect(rows).toHaveLength(2)

    const linkedTitle = screen.getByRole('link', { name: 'Linked Title' })
    expect(linkedTitle).toHaveAttribute('href', 'https://example.com/publication/1')
    expect(linkedTitle).toHaveAttribute('target', '_blank')
    expect(linkedTitle).toHaveAttribute('rel', expect.stringContaining('noopener'))

    expect(screen.getByText('Plain Title')).toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: 'Plain Title' }),
    ).not.toBeInTheDocument()

    const firstRow = rows[0]
    expect(firstRow.querySelector('td:nth-child(2)')?.textContent).toBe('John Doe')
    expect(firstRow.querySelector('td:nth-child(3)')?.textContent).toBe(
      'Computer Science',
    )
    expect(firstRow.querySelector('td:nth-child(4)')?.textContent).toBe('2020')
    expect(firstRow.querySelector('td:nth-child(5)')?.textContent).toBe(
      'Journal of Testing',
    )
    expect(firstRow.querySelector('td:nth-child(6)')?.textContent).toBe('Q1')
    expect(firstRow.querySelector('td:nth-child(7)')?.textContent).toBe('12')
  })

  it('requests the next page and keeps the page number in the URL', async () => {
    const initialPublications = makePublicationsResult(
      [makePublication({ id: 1, title: 'Page 1 Title' })],
      { totalCount: 52, page: 1, totalPages: 3 },
    )
    const secondPage = makePublicationsResult(
      [makePublication({ id: 26, title: 'Page 2 Title' })],
      { totalCount: 52, page: 2, totalPages: 3 },
    )
    mockListAllSintaPublicationsFn.mockResolvedValue(secondPage)
    const onPageChange = vi.fn()

    render(
      <PublicationsPage
        initialPublications={initialPublications}
        onPageChange={onPageChange}
      />,
    )

    expect(screen.getByText(/page 1 of 3/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /previous/i })).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: /next/i }))

    await waitFor(() => {
      expect(mockListAllSintaPublicationsFn).toHaveBeenCalledWith(
        expect.objectContaining({ page: 2, pageSize: 25 }),
      )
    })

    expect(await screen.findByText('Page 2 Title')).toBeInTheDocument()
    expect(onPageChange).toHaveBeenCalledWith(2)
    expect(screen.getByText(/page 2 of 3/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /previous/i })).toBeEnabled()
  })

  it('renders an empty state when no publications match', () => {
    render(
      <PublicationsPage initialPublications={makePublicationsResult([])} />,
    )

    expect(
      screen.getByText(/no publications found/i),
    ).toBeInTheDocument()
  })

  it('shows an inline loading state while a page is being fetched', async () => {
    const initialPublications = makePublicationsResult(
      [makePublication({ id: 1, title: 'Page 1 Title' })],
      { totalCount: 52, page: 1, totalPages: 3 },
    )
    let resolveNextPage!: (value: ListAllSintaPublicationsResult) => void
    mockListAllSintaPublicationsFn.mockReturnValue(
      new Promise<ListAllSintaPublicationsResult>((resolve) => {
        resolveNextPage = resolve
      }),
    )

    render(<PublicationsPage initialPublications={initialPublications} />)

    fireEvent.click(screen.getByRole('button', { name: /next/i }))

    expect(screen.getByText(/loading\.\.\./i)).toBeInTheDocument()

    resolveNextPage(
      makePublicationsResult([makePublication({ id: 26, title: 'Page 2 Title' })], {
        totalCount: 52,
        page: 2,
        totalPages: 3,
      }),
    )
    await waitFor(() => {
      expect(screen.getByText('Page 2 Title')).toBeInTheDocument()
    })
  })

  it('shows an error toast when a page fails to load', async () => {
    const initialPublications = makePublicationsResult(
      [makePublication({ id: 1, title: 'Page 1 Title' })],
      { totalCount: 52, page: 1, totalPages: 3 },
    )
    mockListAllSintaPublicationsFn.mockRejectedValue(new Error('Network error'))

    render(<PublicationsPage initialPublications={initialPublications} />)

    fireEvent.click(screen.getByRole('button', { name: /next/i }))

    await waitFor(() => {
      expect(mockShowErrorToast).toHaveBeenCalledWith(
        expect.stringMatching(/network error/i),
        expect.objectContaining({ id: 'publications-load-error' }),
      )
    })
  })

  it('renders the title language toggle with Original selected by default', () => {
    const initialPublications = makePublicationsResult([
      makePublication({
        id: 1,
        title: 'Original Title',
        titleIndonesian: 'Judul Indonesia',
        titleEnglish: 'English Title',
      }),
    ])

    render(<PublicationsPage initialPublications={initialPublications} />)

    expect(
      screen.getByRole('radiogroup', { name: /title language/i }),
    ).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Original' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    expect(screen.getByRole('radio', { name: 'Indonesian' })).toHaveAttribute(
      'aria-checked',
      'false',
    )
    expect(screen.getByRole('radio', { name: 'English' })).toHaveAttribute(
      'aria-checked',
      'false',
    )
    expect(screen.getByText('Original Title')).toBeInTheDocument()
  })

  it('parses the page search param and drops invalid values', () => {
    expect(parsePublicationsSearch({})).toEqual({})
    expect(parsePublicationsSearch({ page: 3 })).toEqual({ page: 3 })
    expect(parsePublicationsSearch({ page: '2' })).toEqual({ page: 2 })
    expect(parsePublicationsSearch({ page: 'abc' })).toEqual({})
    expect(parsePublicationsSearch({ page: '2abc' })).toEqual({})
    expect(parsePublicationsSearch({ page: '2.5' })).toEqual({})
    expect(parsePublicationsSearch({ page: '' })).toEqual({})
    expect(parsePublicationsSearch({ page: 0 })).toEqual({})
    expect(parsePublicationsSearch({ page: -1 })).toEqual({})
    expect(parsePublicationsSearch({ page: 1.5 })).toEqual({})
  })

  it('switches every title to the chosen language without refetching', () => {
    const initialPublications = makePublicationsResult([
      makePublication({
        id: 1,
        title: 'Original Title',
        titleIndonesian: 'Judul Indonesia',
        titleEnglish: 'English Title',
      }),
      makePublication({
        id: 2,
        title: 'Second Original',
        titleIndonesian: 'Judul Kedua',
        titleEnglish: 'Second English',
      }),
    ])
    const onTitleLanguageChange = vi.fn()

    function StatefulPage() {
      const [titleLanguage, setTitleLanguage] =
        useState<TitleLanguage>('original')
      return (
        <PublicationsPage
          initialPublications={initialPublications}
          titleLanguage={titleLanguage}
          onTitleLanguageChange={(next) => {
            setTitleLanguage(next)
            onTitleLanguageChange(next)
          }}
        />
      )
    }

    render(<StatefulPage />)

    fireEvent.click(screen.getByRole('radio', { name: 'Indonesian' }))

    expect(screen.getByText('Judul Indonesia')).toBeInTheDocument()
    expect(screen.getByText('Judul Kedua')).toBeInTheDocument()
    expect(screen.queryByText('Original Title')).not.toBeInTheDocument()
    expect(onTitleLanguageChange).toHaveBeenCalledWith('indonesian')

    fireEvent.click(screen.getByRole('radio', { name: 'English' }))

    expect(screen.getByText('English Title')).toBeInTheDocument()
    expect(screen.getByText('Second English')).toBeInTheDocument()
    expect(onTitleLanguageChange).toHaveBeenLastCalledWith('english')
    expect(mockListAllSintaPublicationsFn).not.toHaveBeenCalled()
  })

  it('falls back to the original title when the selected translation is missing or empty', () => {
    const initialPublications = makePublicationsResult([
      makePublication({
        id: 1,
        title: 'No Indonesian Title',
        titleIndonesian: null,
        titleEnglish: 'English Title',
      }),
      makePublication({
        id: 2,
        title: 'Empty English Title',
        titleIndonesian: 'Judul Ada',
        titleEnglish: '',
      }),
    ])

    render(
      <PublicationsPage
        initialPublications={initialPublications}
        titleLanguage="english"
      />,
    )

    expect(screen.getByText('English Title')).toBeInTheDocument()
    expect(screen.getByText('Empty English Title')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'English' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
  })

  it('parses the title language search param and drops invalid values', () => {
    expect(parsePublicationsSearch({ titleLanguage: 'indonesian' })).toEqual({
      titleLanguage: 'indonesian',
    })
    expect(
      parsePublicationsSearch({ titleLanguage: 'english', page: 2 }),
    ).toEqual({ titleLanguage: 'english', page: 2 })
    expect(parsePublicationsSearch({ titleLanguage: 'original' })).toEqual({})
    expect(parsePublicationsSearch({ titleLanguage: 'klingon' })).toEqual({})
  })

  it('parses filter search params and drops invalid values', () => {
    expect(parsePublicationsSearch({ query: '  deep learning  ' })).toEqual({
      query: 'deep learning',
    })
    expect(parsePublicationsSearch({ query: '   ' })).toEqual({})
    expect(
      parsePublicationsSearch({ department: 'Computer Science' }),
    ).toEqual({ department: 'Computer Science' })
    expect(parsePublicationsSearch({ department: '' })).toEqual({})
    expect(parsePublicationsSearch({ year: '2021' })).toEqual({ year: 2021 })
    expect(parsePublicationsSearch({ year: 2021 })).toEqual({ year: 2021 })
    expect(parsePublicationsSearch({ year: 'abc' })).toEqual({})
    expect(parsePublicationsSearch({ year: '2020abc' })).toEqual({})
    expect(parsePublicationsSearch({ year: '-2020' })).toEqual({})
    expect(parsePublicationsSearch({ year: 0 })).toEqual({})
    expect(parsePublicationsSearch({ sortBy: 'year' })).toEqual({
      sortBy: 'year',
    })
    expect(parsePublicationsSearch({ sortBy: 'department' })).toEqual({
      sortBy: 'department',
    })
    expect(parsePublicationsSearch({ sortBy: 'author' })).toEqual({})
    expect(parsePublicationsSearch({ sortBy: 'cited' })).toEqual({})
    expect(parsePublicationsSearch({ sortOrder: 'desc' })).toEqual({
      sortOrder: 'desc',
    })
    expect(parsePublicationsSearch({ sortOrder: 'asc' })).toEqual({})
    expect(parsePublicationsSearch({ sortOrder: 'sideways' })).toEqual({})
    expect(
      parsePublicationsSearch({
        page: '2',
        titleLanguage: 'english',
        query: 'graph',
        department: 'Mathematics',
        year: '2020',
        sortBy: 'department',
        sortOrder: 'desc',
      }),
    ).toEqual({
      page: 2,
      titleLanguage: 'english',
      query: 'graph',
      department: 'Mathematics',
      year: 2020,
      sortBy: 'department',
      sortOrder: 'desc',
    })
  })

  it('overrides invalid raw URL values before they reach the loader', () => {
    // The router merges the raw search with the validateSearch result, so
    // invalid values must be returned as explicit undefined to be dropped.
    const rawSearch = {
      page: '-5',
      year: 'abc',
      titleLanguage: 'klingon',
      sortBy: 'cited',
      sortOrder: 'sideways',
      query: '',
      department: '   ',
    }

    expect({ ...rawSearch, ...parsePublicationsSearch(rawSearch) }).toStrictEqual({
      page: undefined,
      year: undefined,
      titleLanguage: undefined,
      sortBy: undefined,
      sortOrder: undefined,
      query: undefined,
      department: undefined,
    })
  })

  it('normalizes stale department and year params against the available options', () => {
    const filterOptions = {
      departments: ['Computer Science'],
      years: [2020],
    }

    // Dropping a stale filter also resets the page: the result set changed.
    expect(
      normalizePublicationsSearch(
        {
          department: 'Deleted Department',
          year: 1999,
          query: 'graph',
          page: 2,
        },
        filterOptions,
      ),
    ).toEqual({ query: 'graph' })

    expect(
      normalizePublicationsSearch(
        {
          department: 'Computer Science',
          year: 2020,
          sortBy: 'year',
        },
        filterOptions,
      ),
    ).toEqual({
      department: 'Computer Science',
      year: 2020,
      sortBy: 'year',
    })

    expect(
      normalizePublicationsSearch({ department: 'Anything' }, {
        departments: [],
        years: [],
      }),
    ).toEqual({})
  })

  it('drops stale department and year params before querying in the route loader', async () => {
    mockGetSintaPublicationFilterOptionsFn.mockResolvedValue({
      departments: ['Computer Science'],
      years: [2020],
    })
    mockListAllSintaPublicationsFn.mockResolvedValue(makePublicationsResult([]))

    const loader = (
      Route as unknown as {
        loader: (args: {
          deps: Record<string, unknown>
        }) => Promise<unknown>
      }
    ).loader
    await loader({
      deps: {
        page: 4,
        query: 'graph',
        department: 'Deleted Department',
        year: 1999,
      },
    })

    expect(mockListAllSintaPublicationsFn).toHaveBeenLastCalledWith({
      query: 'graph',
    })
  })

  it('lists every distinct department and year in the filter selects', () => {
    render(
      <PublicationsPage
        initialPublications={makePublicationsResult([])}
        initialFilterOptions={{
          departments: ['Computer Science', 'Mathematics'],
          years: [2021, 2020],
        }}
      />,
    )

    const departmentSelect = screen.getByRole('combobox', {
      name: /department/i,
    })
    expect(
      [...departmentSelect.querySelectorAll('option')].map((option) =>
        option.textContent?.trim(),
      ),
    ).toEqual(['All Departments', 'Computer Science', 'Mathematics'])

    const yearSelect = screen.getByRole('combobox', { name: /year/i })
    expect(
      [...yearSelect.querySelectorAll('option')].map((option) =>
        option.textContent?.trim(),
      ),
    ).toEqual(['All Years', '2021', '2020'])

    const sortBySelect = screen.getByRole('combobox', { name: /sort by/i })
    expect(
      [...sortBySelect.querySelectorAll('option')].map((option) =>
        option.textContent?.trim(),
      ),
    ).toEqual(['Sort by Author', 'Sort by Year', 'Sort by Department'])
  })

  it('submits the search text and requests the first page', async () => {
    const initialPublications = makePublicationsResult(
      [makePublication({ id: 1, title: 'Page 2 Title' })],
      { totalCount: 30, page: 2, totalPages: 2 },
    )
    mockListAllSintaPublicationsFn.mockResolvedValue(
      makePublicationsResult([makePublication({ id: 2, title: 'Filtered Title' })], {
        totalCount: 1,
      }),
    )
    const onFilterChange = vi.fn()

    render(
      <PublicationsPage
        initialPublications={initialPublications}
        onFilterChange={onFilterChange}
      />,
    )

    fireEvent.change(
      screen.getByRole('searchbox', { name: /search publications/i }),
      { target: { value: '  deep learning  ' } },
    )
    fireEvent.click(screen.getByRole('button', { name: /^search$/i }))

    await waitFor(() => {
      expect(mockListAllSintaPublicationsFn).toHaveBeenCalledWith(
        expect.objectContaining({ query: 'deep learning', page: 1 }),
      )
    })

    expect(onFilterChange).toHaveBeenCalledWith({
      query: 'deep learning',
      department: null,
      year: null,
      sortBy: 'author',
      sortOrder: 'asc',
    })
    expect(await screen.findByText('Filtered Title')).toBeInTheDocument()
  })

  it('applies department, year, sort column, and sort order changes and resets to page 1', async () => {
    mockListAllSintaPublicationsFn.mockResolvedValue(
      makePublicationsResult([]),
    )
    const initialPublications = makePublicationsResult(
      [makePublication({ id: 1, title: 'Page 2 Title' })],
      { totalCount: 30, page: 2, totalPages: 2 },
    )

    function StatefulPage() {
      const [filters, setFilters] = useState<PublicationsFilterState>(
        defaultPublicationsFilters(),
      )
      return (
        <PublicationsPage
          initialPublications={initialPublications}
          initialFilterOptions={{
            departments: ['Computer Science', 'Mathematics'],
            years: [2021, 2020],
          }}
          filters={filters}
          onFilterChange={setFilters}
        />
      )
    }

    render(<StatefulPage />)

    fireEvent.change(
      screen.getByRole('combobox', { name: /department/i }),
      { target: { value: 'Computer Science' } },
    )
    await waitFor(() => {
      expect(mockListAllSintaPublicationsFn).toHaveBeenLastCalledWith(
        expect.objectContaining({ department: 'Computer Science', page: 1 }),
      )
    })

    fireEvent.change(screen.getByRole('combobox', { name: /year/i }), {
      target: { value: '2021' },
    })
    await waitFor(() => {
      expect(mockListAllSintaPublicationsFn).toHaveBeenLastCalledWith(
        expect.objectContaining({
          department: 'Computer Science',
          year: 2021,
          page: 1,
        }),
      )
    })

    fireEvent.change(screen.getByRole('combobox', { name: /sort by/i }), {
      target: { value: 'year' },
    })
    await waitFor(() => {
      expect(mockListAllSintaPublicationsFn).toHaveBeenLastCalledWith(
        expect.objectContaining({ sortBy: 'year', page: 1 }),
      )
    })

    fireEvent.change(screen.getByRole('combobox', { name: /sort order/i }), {
      target: { value: 'desc' },
    })
    await waitFor(() => {
      expect(mockListAllSintaPublicationsFn).toHaveBeenLastCalledWith(
        expect.objectContaining({ sortBy: 'year', sortOrder: 'desc', page: 1 }),
      )
    })
  })

  it('clears every filter back to the default view', async () => {
    mockListAllSintaPublicationsFn.mockResolvedValue(
      makePublicationsResult([]),
    )
    const onFilterChange = vi.fn()

    render(
      <PublicationsPage
        initialPublications={makePublicationsResult([])}
        filters={{
          query: 'deep',
          department: 'Computer Science',
          year: 2021,
          sortBy: 'year',
          sortOrder: 'desc',
        }}
        onFilterChange={onFilterChange}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /clear filters/i }))

    await waitFor(() => {
      expect(mockListAllSintaPublicationsFn).toHaveBeenLastCalledWith(
        expect.objectContaining({
          query: undefined,
          department: undefined,
          year: undefined,
          sortBy: 'author',
          sortOrder: 'asc',
          page: 1,
        }),
      )
    })
    expect(onFilterChange).toHaveBeenLastCalledWith({
      query: '',
      department: null,
      year: null,
      sortBy: 'author',
      sortOrder: 'asc',
    })
  })
})
