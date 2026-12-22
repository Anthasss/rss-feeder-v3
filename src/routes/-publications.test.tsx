import '@testing-library/jest-dom/vitest'
import { useState } from 'react'
import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { TitleLanguage } from '@/lib/publication-title'
import {
  defaultPublicationsFilters,
  type PublicationsFilterState,
} from '@/lib/publication-filters'
import type {
  ListAllSintaPublicationsResult,
  SintaPublication,
} from '@/server/sinta-authors-core'

const mockListAllSintaPublicationsFn = vi.fn()
const mockGetSintaPublicationFilterOptionsFn = vi.fn()

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (opts: Record<string, unknown>) => opts,
  redirect: (options: Record<string, unknown>) =>
    Object.assign(new Error('redirect'), { options }),
}))

vi.mock('@/server/sinta-authors', () => ({
  listAllSintaPublicationsFn: (opts?: { data?: unknown }) =>
    mockListAllSintaPublicationsFn(opts?.data),
  getSintaPublicationFilterOptionsFn: () =>
    mockGetSintaPublicationFilterOptionsFn(),
}))

import {
  PublicationsPage,
  applyPublicationFilterChange,
  clearPublicationFilters,
  isCanonicalPublicationSearch,
  normalizePublicationsSearch,
  parsePublicationsSearch,
  Route,
  withPublicationPage,
  type PublicationsSearch,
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

interface LoaderTestArgs {
  deps: Record<string, unknown>
  location: { search: Record<string, unknown> }
}

async function runLoader(args: LoaderTestArgs): Promise<unknown> {
  const loader = (
    Route as unknown as {
      loader: (args: LoaderTestArgs) => Promise<unknown>
    }
  ).loader
  return loader(args)
}

async function runLoaderExpectingRedirect(args: LoaderTestArgs) {
  try {
    await runLoader(args)
  } catch (error) {
    return error as {
      options: {
        to?: string
        replace?: boolean
        search?: Record<string, unknown>
      }
    }
  }
  throw new Error('Expected the loader to throw a redirect')
}

describe('PublicationsPage', () => {
  beforeEach(() => {
    mockListAllSintaPublicationsFn.mockReset()
    mockGetSintaPublicationFilterOptionsFn.mockReset()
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

  it('requests the next page through the URL instead of fetching it directly', () => {
    const initialPublications = makePublicationsResult(
      [makePublication({ id: 1, title: 'Page 1 Title' })],
      { totalCount: 52, page: 1, totalPages: 3 },
    )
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

    expect(onPageChange).toHaveBeenCalledOnce()
    expect(onPageChange).toHaveBeenCalledWith(2)
    expect(mockListAllSintaPublicationsFn).not.toHaveBeenCalled()
  })

  it('renders an empty state when no publications match', () => {
    render(
      <PublicationsPage initialPublications={makePublicationsResult([])} />,
    )

    expect(
      screen.getByText(/no publications found/i),
    ).toBeInTheDocument()
  })

  it('shows an inline loading state while the route is fetching', () => {
    render(
      <PublicationsPage
        initialPublications={makePublicationsResult([])}
        isLoading
      />,
    )

    expect(screen.getByText(/loading\.\.\./i)).toBeInTheDocument()
    expect(screen.getByText(/loading publications/i)).toBeInTheDocument()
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

  it('recognizes a canonical URL search and rejects redundant or malformed params', () => {
    expect(isCanonicalPublicationSearch({ page: '2' }, { page: 2 })).toBe(true)
    expect(
      isCanonicalPublicationSearch(
        { page: '2', department: 'Computer Science' },
        { page: 2, department: 'Computer Science' },
      ),
    ).toBe(true)
    expect(isCanonicalPublicationSearch({ page: '2' }, { page: undefined })).toBe(
      false,
    )
    expect(isCanonicalPublicationSearch({}, { page: 2 })).toBe(false)
    expect(
      isCanonicalPublicationSearch({ page: '2', query: '' }, { page: 2 }),
    ).toBe(false)
    expect(
      isCanonicalPublicationSearch({ page: 'abc' }, { page: undefined }),
    ).toBe(false)
    expect(isCanonicalPublicationSearch({ unknown: 'value' }, {})).toBe(false)
  })

  it('redirects to the canonical URL when the loader drops stale department and year params', async () => {
    mockGetSintaPublicationFilterOptionsFn.mockResolvedValue({
      departments: ['Computer Science'],
      years: [2020],
    })
    mockListAllSintaPublicationsFn.mockResolvedValue(makePublicationsResult([]))

    const redirect = await runLoaderExpectingRedirect({
      deps: {
        page: 4,
        query: 'graph',
        department: 'Deleted Department',
        year: 1999,
      },
      location: {
        search: {
          page: '4',
          query: 'graph',
          department: 'Deleted Department',
          year: '1999',
        },
      },
    })

    expect(mockListAllSintaPublicationsFn).toHaveBeenLastCalledWith({
      query: 'graph',
    })
    expect(redirect.options).toMatchObject({
      to: '/publications',
      replace: true,
      search: { query: 'graph' },
    })
  })

  it('redirects to the clamped page when the requested page is past the end', async () => {
    mockGetSintaPublicationFilterOptionsFn.mockResolvedValue({
      departments: [],
      years: [],
    })
    mockListAllSintaPublicationsFn.mockResolvedValue(
      makePublicationsResult([makePublication()], {
        page: 2,
        totalCount: 26,
        totalPages: 2,
      }),
    )

    const redirect = await runLoaderExpectingRedirect({
      deps: { page: 9 },
      location: { search: { page: '9' } },
    })

    expect(redirect.options).toMatchObject({
      to: '/publications',
      replace: true,
      search: { page: 2 },
    })
  })

  it('rewrites malformed and unknown raw search params to the canonical URL while keeping the title language', async () => {
    mockGetSintaPublicationFilterOptionsFn.mockResolvedValue({
      departments: [],
      years: [],
    })
    mockListAllSintaPublicationsFn.mockResolvedValue(makePublicationsResult([]))

    const redirect = await runLoaderExpectingRedirect({
      deps: { page: 1, titleLanguage: 'english' },
      location: {
        search: {
          page: 'abc',
          sortBy: 'cited',
          sortOrder: 'sideways',
          titleLanguage: 'english',
          unknown: 'value',
        },
      },
    })

    expect(redirect.options).toMatchObject({
      to: '/publications',
      replace: true,
      search: { titleLanguage: 'english' },
    })
  })

  it('keeps the URL when the search is already canonical and fetches once', async () => {
    mockGetSintaPublicationFilterOptionsFn.mockResolvedValue({
      departments: ['Computer Science'],
      years: [2020],
    })
    const initialPublications = makePublicationsResult([makePublication()], {
      page: 2,
      totalCount: 26,
      totalPages: 2,
    })
    mockListAllSintaPublicationsFn.mockResolvedValue(initialPublications)

    await expect(
      runLoader({
        deps: { page: 2, department: 'Computer Science' },
        location: { search: { page: '2', department: 'Computer Science' } },
      }),
    ).resolves.toEqual({
      initialPublications,
      filterOptions: {
        departments: ['Computer Science'],
        years: [2020],
      },
    })

    expect(mockListAllSintaPublicationsFn).toHaveBeenCalledTimes(1)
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

  it('submits the search text by updating the URL without fetching', () => {
    const onFilterChange = vi.fn()

    render(
      <PublicationsPage
        initialPublications={makePublicationsResult([
          makePublication({ id: 1, title: 'Page 2 Title' }),
        ])}
        onFilterChange={onFilterChange}
      />,
    )

    fireEvent.change(
      screen.getByRole('searchbox', { name: /search publications/i }),
      { target: { value: '  deep learning  ' } },
    )
    fireEvent.click(screen.getByRole('button', { name: /^search$/i }))

    expect(onFilterChange).toHaveBeenCalledTimes(1)
    expect(onFilterChange).toHaveBeenCalledWith('query', 'deep learning')
    expect(mockListAllSintaPublicationsFn).not.toHaveBeenCalled()
  })

  it('applies department, year, sort column, and sort order changes as URL updates', () => {
    const onFilterChange = vi.fn()

    function StatefulPage() {
      const [filters, setFilters] = useState<PublicationsFilterState>(
        defaultPublicationsFilters(),
      )
      return (
        <PublicationsPage
          initialPublications={makePublicationsResult([
            makePublication({ id: 1, title: 'Page 1 Title' }),
          ])}
          initialFilterOptions={{
            departments: ['Computer Science', 'Mathematics'],
            years: [2021, 2020],
          }}
          filters={filters}
          onFilterChange={(key, value) => {
            setFilters((previous) => ({ ...previous, [key]: value }))
            onFilterChange(key, value)
          }}
        />
      )
    }

    render(<StatefulPage />)

    fireEvent.change(
      screen.getByRole('combobox', { name: /department/i }),
      { target: { value: 'Computer Science' } },
    )
    expect(onFilterChange).toHaveBeenLastCalledWith(
      'department',
      'Computer Science',
    )

    fireEvent.change(screen.getByRole('combobox', { name: /year/i }), {
      target: { value: '2021' },
    })
    expect(onFilterChange).toHaveBeenLastCalledWith('year', 2021)

    fireEvent.change(screen.getByRole('combobox', { name: /sort by/i }), {
      target: { value: 'year' },
    })
    expect(onFilterChange).toHaveBeenLastCalledWith('sortBy', 'year')

    fireEvent.change(screen.getByRole('combobox', { name: /sort order/i }), {
      target: { value: 'desc' },
    })
    expect(onFilterChange).toHaveBeenLastCalledWith('sortOrder', 'desc')

    // The stateful parent applied every change, so none was overwritten.
    expect(
      screen.getByRole('combobox', { name: /department/i }),
    ).toHaveValue('Computer Science')
    expect(screen.getByRole('combobox', { name: /year/i })).toHaveValue('2021')
    expect(screen.getByRole('combobox', { name: /sort by/i })).toHaveValue(
      'year',
    )
    expect(screen.getByRole('combobox', { name: /sort order/i })).toHaveValue(
      'desc',
    )
    expect(mockListAllSintaPublicationsFn).not.toHaveBeenCalled()
  })

  it('composes rapid filter changes from the latest search instead of overwriting', () => {
    let search: PublicationsSearch = {}
    search = applyPublicationFilterChange(search, 'department', 'Computer Science')
    search = applyPublicationFilterChange(search, 'year', 2021)

    expect(search).toEqual({
      department: 'Computer Science',
      year: 2021,
    })
  })

  it('resets the page on a filter change and omits the default page', () => {
    expect(
      applyPublicationFilterChange(
        { query: 'graph', page: 3 },
        'department',
        'Computer Science',
      ),
    ).toEqual({ query: 'graph', department: 'Computer Science' })

    expect(withPublicationPage({ query: 'graph' }, 2)).toEqual({
      query: 'graph',
      page: 2,
    })
    expect(withPublicationPage({ query: 'graph', page: 2 }, 1)).toEqual({
      query: 'graph',
    })
  })

  it('clears every filter while keeping the title language', () => {
    expect(
      clearPublicationFilters({
        titleLanguage: 'english',
        query: 'deep',
        department: 'Computer Science',
        year: 2021,
        sortBy: 'year',
        sortOrder: 'desc',
        page: 3,
      }),
    ).toEqual({ titleLanguage: 'english' })
  })

  it('clears every filter back to the default view', () => {
    const onClearFilters = vi.fn()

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
        onClearFilters={onClearFilters}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /clear filters/i }))

    expect(onClearFilters).toHaveBeenCalledTimes(1)
    expect(
      screen.getByRole('searchbox', { name: /search publications/i }),
    ).toHaveValue('')
    expect(mockListAllSintaPublicationsFn).not.toHaveBeenCalled()
  })
})
