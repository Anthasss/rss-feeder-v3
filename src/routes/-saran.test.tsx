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
import type { Feed } from '@/db/schema'
import type { ListSaranResult, SaranListItem } from '@/server/saran-core'

const mockListSaranFn = vi.fn()

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (opts: Record<string, unknown>) => opts,
}))

vi.mock('@/server/feeds', () => ({
  listFeedsFn: () => Promise.resolve([]),
}))

vi.mock('@/server/saran', () => ({
  listSaranFn: (opts?: { data?: unknown }) => mockListSaranFn(opts?.data),
  listSaranPersonasFn: () => Promise.resolve([]),
}))

import { SaranPage } from './saran'

function makeFeed(overrides: Partial<Feed> = {}): Feed {
  return {
    id: 1,
    url: 'https://news.example.com/rss.xml',
    title: 'Pos Kupang',
    description: 'Regional news',
    siteUrl: null,
    isActive: true,
    lastFetchedAt: null,
    createdAt: new Date('2026-11-01T00:00:00.000Z'),
    updatedAt: new Date('2026-11-01T00:00:00.000Z'),
    ...overrides,
  }
}

function makeSaranItem(
  overrides: Partial<SaranListItem> = {},
): SaranListItem {
  return {
    id: 1,
    articleId: 101,
    articleTitle: 'Warga Desa Oelbubuk Kesulitan Air Bersih',
    articleUrl: 'https://news.example.com/oelbubuk-air-bersih',
    feedId: 1,
    feedTitle: 'Pos Kupang',
    persona: 'mahasiswa yang santai',
    masalah:
      'Warga Desa Oelbubuk kesulitan memperoleh air bersih dan harus berjalan sekitar 3 km ke sumber air.',
    saran:
      'Kayaknya pemda perlu bikin bak penampung sama jaringan pipa di Oelbubuk deh, kasihan warga harus jalan 3 km buat dapat air.',
    buktiKutipan: 'harus berjalan 3 km ke sumber air',
    createdAt: new Date('2026-11-15T10:30:00.000Z'),
    ...overrides,
  }
}

function makeSaranResult(
  items: SaranListItem[],
  overrides: Partial<ListSaranResult> = {},
): ListSaranResult {
  return {
    items,
    totalCount: items.length,
    page: 1,
    pageSize: 25,
    totalPages: items.length === 0 ? 0 : 1,
    ...overrides,
  }
}

describe('SaranPage', () => {
  beforeEach(() => {
    mockListSaranFn.mockReset()
  })

  afterEach(() => {
    cleanup()
  })

  it('renders the Saran header, subtitle, total count, and 5-column read-only table', () => {
    const initialSaran = makeSaranResult(
      [
        makeSaranItem({
          id: 10,
          feedTitle: 'Pos Kupang',
          articleTitle: 'Warga Desa Oelbubuk Kesulitan Air Bersih',
          articleUrl: 'https://news.example.com/oelbubuk-air-bersih',
          persona: 'mahasiswa yang santai',
          masalah: 'Masalah air bersih di Desa Oelbubuk.',
          saran: 'Bangun bak penampung air bersih.',
          buktiKutipan: 'kesulitan air bersih sejak Agustus',
          createdAt: new Date('2026-11-15T10:30:00.000Z'),
        }),
      ],
      { totalCount: 42, totalPages: 2 },
    )

    render(<SaranPage initialSaran={initialSaran} />)

    expect(
      screen.getByRole('heading', { level: 1, name: /^saran$/i }),
    ).toBeInTheDocument()
    expect(screen.getByText(/42 saran/i)).toBeInTheDocument()

    const table = screen.getByRole('table')
    const headers = within(table)
      .getAllByRole('columnheader')
      .map((th) => th.textContent?.trim())
    expect(headers).toEqual([
      'Saran',
      'Masalah',
      'Bukti Kutipan',
      'Persona',
      'Feed',
    ])

    const rows = within(table).getAllByRole('row')
    expect(rows).toHaveLength(2)

    const dataRow = rows[1]!
    const cells = within(dataRow).getAllByRole('cell')
    expect(cells).toHaveLength(5)
    expect(cells[0]).toHaveTextContent('Bangun bak penampung air bersih.')
    expect(cells[1]).toHaveTextContent('Masalah air bersih di Desa Oelbubuk.')
    expect(cells[2]).toHaveTextContent('kesulitan air bersih sejak Agustus')
    expect(cells[3]).toHaveTextContent('mahasiswa yang santai')
    expect(cells[4]).toHaveTextContent('Pos Kupang')
    expect(dataRow).not.toHaveTextContent('Warga Desa Oelbubuk Kesulitan Air Bersih')
    expect(dataRow).not.toHaveTextContent('2026-11-15 18:30 GMT+8')
  })

  it('wraps Masalah, Saran, and Bukti Kutipan naturally without single-line truncation', () => {
    const longMasalah =
      'Permasalahan akses jalan rusak sepanjang dua belas kilometer yang menghambat distribusi hasil pertanian warga desa selama musim hujan.'
    const longSaran =
      'Pemerintah daerah sebaiknya segera menganggarkan perbaikan jalan desa secara bertahap dimulai dari titik terparah agar distribusi pangan tidak terhambat.'
    const longKutipan =
      'jalan rusak sepanjang dua belas kilometer menghambat distribusi hasil pertanian warga'

    render(
      <SaranPage
        initialSaran={makeSaranResult([
          makeSaranItem({
            masalah: longMasalah,
            saran: longSaran,
            buktiKutipan: longKutipan,
          }),
        ])}
      />,
    )

    for (const text of [longMasalah, longSaran, longKutipan]) {
      const cell = screen.getByText(text).closest('td')
      expect(cell).not.toBeNull()
      expect(cell).not.toHaveClass('truncate', 'whitespace-nowrap')
      expect(cell).toHaveTextContent(text)
    }
  })

  it('links Bukti Kutipan to external article URL when articleUrl is present and renders plain italic text otherwise', () => {
    render(
      <SaranPage
        initialSaran={makeSaranResult([
          makeSaranItem({
            id: 1,
            buktiKutipan: 'Linked quote from article',
            articleUrl: 'https://news.example.com/linked',
          }),
          makeSaranItem({
            id: 2,
            buktiKutipan: 'Unlinked quote without url',
            articleUrl: null,
          }),
        ])}
      />,
    )

    const link = screen.getByRole('link', { name: 'Linked quote from article' })
    expect(link).toHaveAttribute('href', 'https://news.example.com/linked')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    expect(link.querySelector('svg')).toBeInTheDocument()

    expect(
      screen.queryByRole('link', { name: 'Unlinked quote without url' }),
    ).not.toBeInTheDocument()
    const unlinkedQuote = screen.getByText('Unlinked quote without url')
    expect(unlinkedQuote).toBeInTheDocument()
    expect(unlinkedQuote.closest('td')).toHaveClass('italic')
  })

  it('supports server-side pagination with Showing X–Y of Z · Page P of T and Previous/Next buttons', async () => {
    const page1Items = Array.from({ length: 25 }, (_, index) =>
      makeSaranItem({
        id: index + 1,
        saran: `Saran ${index + 1}`,
      }),
    )
    const page2Items = Array.from({ length: 5 }, (_, index) =>
      makeSaranItem({
        id: 26 + index,
        saran: `Saran ${26 + index}`,
      }),
    )

    const page1Result = makeSaranResult(page1Items, {
      totalCount: 30,
      page: 1,
      pageSize: 25,
      totalPages: 2,
    })
    const page2Result = makeSaranResult(page2Items, {
      totalCount: 30,
      page: 2,
      pageSize: 25,
      totalPages: 2,
    })

    mockListSaranFn
      .mockResolvedValueOnce(page2Result)
      .mockResolvedValueOnce(page1Result)

    render(<SaranPage initialSaran={page1Result} />)

    expect(
      screen.getByText(/Showing 1–25 of 30 · Page 1 of 2/),
    ).toBeInTheDocument()
    const prevButton = screen.getByRole('button', { name: /previous/i })
    const nextButton = screen.getByRole('button', { name: /next/i })
    expect(prevButton).toBeDisabled()
    expect(nextButton).toBeEnabled()

    fireEvent.click(nextButton)

    await waitFor(() => {
      expect(mockListSaranFn).toHaveBeenCalledWith({ page: 2 })
    })
    expect(
      await screen.findByText(/Showing 26–30 of 30 · Page 2 of 2/),
    ).toBeInTheDocument()
    expect(screen.getByText('Saran 26')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /previous/i })).toBeEnabled()
    expect(screen.getByRole('button', { name: /next/i })).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: /previous/i }))

    await waitFor(() => {
      expect(mockListSaranFn).toHaveBeenCalledWith({ page: 1 })
    })
    expect(
      await screen.findByText(/Showing 1–25 of 30 · Page 1 of 2/),
    ).toBeInTheDocument()
  })

  it('renders an empty state when no Saran records exist', () => {
    render(<SaranPage initialSaran={makeSaranResult([])} />)

    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.getByText(/no saran records found/i)).toBeInTheDocument()
  })

  it('renders searchbar, Feed, Persona, From/To dates, and Sort Order controls without Clear filters by default', () => {
    const feeds = [
      makeFeed({ id: 1, title: 'Pos Kupang' }),
      makeFeed({ id: 2, title: 'Timor Express' }),
    ]
    const personas = ['guru', 'mahasiswa yang santai']

    render(
      <SaranPage
        initialSaran={makeSaranResult([makeSaranItem()])}
        feeds={feeds}
        personas={personas}
      />,
    )

    expect(screen.getByLabelText(/search saran/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^search$/i })).toBeInTheDocument()

    const feedSelect = screen.getByLabelText(/^feed$/i) as HTMLSelectElement
    expect(
      Array.from(feedSelect.options).map((opt) => opt.textContent),
    ).toEqual(['All Feeds', 'Pos Kupang', 'Timor Express'])

    const personaSelect = screen.getByLabelText(
      /^persona$/i,
    ) as HTMLSelectElement
    expect(
      Array.from(personaSelect.options).map((opt) => opt.textContent),
    ).toEqual(['All Personas', 'guru', 'mahasiswa yang santai'])

    expect(screen.getByLabelText(/from date/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/to date/i)).toBeInTheDocument()

    const sortSelect = screen.getByLabelText(/sort order/i) as HTMLSelectElement
    expect(sortSelect.value).toBe('desc')
    expect(
      Array.from(sortSelect.options).map((opt) => opt.textContent),
    ).toEqual(['Newest first', 'Oldest first'])

    expect(
      screen.queryByRole('button', { name: /clear filters/i }),
    ).not.toBeInTheDocument()
  })

  it('submits search, applies Feed/Persona/date/sort filters, resets to page 1, and preserves filters across pagination', async () => {
    const feeds = [
      makeFeed({ id: 1, title: 'Pos Kupang' }),
      makeFeed({ id: 2, title: 'Timor Express' }),
    ]
    const personas = ['guru', 'nelayan']
    const page2Initial = makeSaranResult(
      [makeSaranItem({ id: 1, articleTitle: 'Initial Page 2' })],
      { totalCount: 30, page: 2, pageSize: 25, totalPages: 2 },
    )
    const filteredPage1 = makeSaranResult(
      [makeSaranItem({ id: 2, articleTitle: 'Filtered Page 1' })],
      { totalCount: 30, page: 1, pageSize: 25, totalPages: 2 },
    )
    const filteredPage2 = makeSaranResult(
      [makeSaranItem({ id: 3, articleTitle: 'Filtered Page 2' })],
      { totalCount: 30, page: 2, pageSize: 25, totalPages: 2 },
    )

    mockListSaranFn
      .mockResolvedValueOnce(filteredPage1)
      .mockResolvedValueOnce(filteredPage1)
      .mockResolvedValueOnce(filteredPage1)
      .mockResolvedValueOnce(filteredPage1)
      .mockResolvedValueOnce(filteredPage1)
      .mockResolvedValueOnce(filteredPage1)
      .mockResolvedValueOnce(filteredPage2)

    render(
      <SaranPage
        initialSaran={page2Initial}
        feeds={feeds}
        personas={personas}
      />,
    )

    // 1. Searchbar submit resets to page 1
    const searchInput = screen.getByLabelText(/search saran/i)
    fireEvent.change(searchInput, { target: { value: '  air bersih  ' } })
    fireEvent.click(screen.getByRole('button', { name: /^search$/i }))

    await waitFor(() => {
      expect(mockListSaranFn).toHaveBeenCalledWith({
        query: 'air bersih',
        page: 1,
      })
    })
    expect(
      screen.getByRole('button', { name: /clear filters/i }),
    ).toBeInTheDocument()

    // 2. Feed filter
    fireEvent.change(screen.getByLabelText(/^feed$/i), {
      target: { value: '2' },
    })
    await waitFor(() => {
      expect(mockListSaranFn).toHaveBeenCalledWith({
        query: 'air bersih',
        feedId: 2,
        page: 1,
      })
    })

    // 3. Persona filter
    fireEvent.change(screen.getByLabelText(/^persona$/i), {
      target: { value: 'nelayan' },
    })
    await waitFor(() => {
      expect(mockListSaranFn).toHaveBeenCalledWith({
        query: 'air bersih',
        feedId: 2,
        persona: 'nelayan',
        page: 1,
      })
    })

    // 4. From / To date filters
    fireEvent.change(screen.getByLabelText(/from date/i), {
      target: { value: '2026-11-01' },
    })
    await waitFor(() => {
      expect(mockListSaranFn).toHaveBeenCalledWith({
        query: 'air bersih',
        feedId: 2,
        persona: 'nelayan',
        from: '2026-11-01',
        page: 1,
      })
    })

    fireEvent.change(screen.getByLabelText(/to date/i), {
      target: { value: '2026-11-30' },
    })
    await waitFor(() => {
      expect(mockListSaranFn).toHaveBeenCalledWith({
        query: 'air bersih',
        feedId: 2,
        persona: 'nelayan',
        from: '2026-11-01',
        to: '2026-11-30',
        page: 1,
      })
    })

    // 5. Sort Order
    fireEvent.change(screen.getByLabelText(/sort order/i), {
      target: { value: 'asc' },
    })
    await waitFor(() => {
      expect(mockListSaranFn).toHaveBeenCalledWith({
        query: 'air bersih',
        feedId: 2,
        persona: 'nelayan',
        from: '2026-11-01',
        to: '2026-11-30',
        sortOrder: 'asc',
        page: 1,
      })
    })

    // 6. Pagination preserves active filters
    fireEvent.click(screen.getByRole('button', { name: /next/i }))
    await waitFor(() => {
      expect(mockListSaranFn).toHaveBeenCalledWith({
        query: 'air bersih',
        feedId: 2,
        persona: 'nelayan',
        from: '2026-11-01',
        to: '2026-11-30',
        sortOrder: 'asc',
        page: 2,
      })
    })
  })

  it('rejects invalid date range cleanly without calling listSaranFn and resets everything on Clear filters', async () => {
    const defaultResult = makeSaranResult([makeSaranItem()])
    mockListSaranFn.mockResolvedValue(defaultResult)

    render(
      <SaranPage
        initialSaran={defaultResult}
        feeds={[makeFeed({ id: 1, title: 'Pos Kupang' })]}
        personas={['guru']}
      />,
    )

    fireEvent.change(screen.getByLabelText(/from date/i), {
      target: { value: '2026-11-20' },
    })
    await waitFor(() => {
      expect(mockListSaranFn).toHaveBeenCalledTimes(1)
    })

    fireEvent.change(screen.getByLabelText(/to date/i), {
      target: { value: '2026-11-10' },
    })

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /from date must be on or before to date/i,
    )
    expect(mockListSaranFn).toHaveBeenCalledTimes(1)

    const csvUrlDuringError = new URL(
      screen.getByRole('link', { name: /export csv/i }).getAttribute('href')!,
      'http://localhost',
    )
    expect(csvUrlDuringError.searchParams.get('from')).toBe('2026-11-20')
    expect(csvUrlDuringError.searchParams.get('to')).toBeNull()

    const jsonlUrlDuringError = new URL(
      screen.getByRole('link', { name: /export jsonl/i }).getAttribute('href')!,
      'http://localhost',
    )
    expect(jsonlUrlDuringError.searchParams.get('from')).toBe('2026-11-20')
    expect(jsonlUrlDuringError.searchParams.get('to')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /clear filters/i }))

    await waitFor(() => {
      expect(mockListSaranFn).toHaveBeenLastCalledWith({ page: 1 })
    })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /clear filters/i }),
    ).not.toBeInTheDocument()
    expect((screen.getByLabelText(/from date/i) as HTMLInputElement).value).toBe(
      '',
    )
    expect((screen.getByLabelText(/to date/i) as HTMLInputElement).value).toBe(
      '',
    )
  })

  it('renders Export CSV and Export JSONL links in the header with scope=saran and active filters', async () => {
    const defaultResult = makeSaranResult([makeSaranItem()])
    mockListSaranFn.mockResolvedValue(defaultResult)

    render(
      <SaranPage
        initialSaran={defaultResult}
        feeds={[makeFeed({ id: 2, title: 'Timor Express' })]}
        personas={['nelayan']}
      />,
    )

    const csvLink = screen.getByRole('link', { name: /export csv/i })
    const jsonlLink = screen.getByRole('link', { name: /export jsonl/i })

    expect(csvLink).toHaveAttribute('download', 'saran-dataset.csv')
    expect(jsonlLink).toHaveAttribute('download', 'saran-dataset.jsonl')

    const initialCsvUrl = new URL(
      csvLink.getAttribute('href')!,
      'http://localhost',
    )
    expect(initialCsvUrl.pathname).toBe('/api/saran/export')
    expect(initialCsvUrl.searchParams.get('format')).toBe('csv')
    expect(initialCsvUrl.searchParams.get('scope')).toBe('saran')
    expect(initialCsvUrl.searchParams.get('sortOrder')).toBe('desc')
    expect(initialCsvUrl.searchParams.get('query')).toBeNull()

    fireEvent.change(screen.getByLabelText(/search saran/i), {
      target: { value: '  air bersih  ' },
    })
    fireEvent.click(screen.getByRole('button', { name: /^search$/i }))
    fireEvent.change(screen.getByLabelText(/^feed$/i), {
      target: { value: '2' },
    })
    fireEvent.change(screen.getByLabelText(/^persona$/i), {
      target: { value: 'nelayan' },
    })
    fireEvent.change(screen.getByLabelText(/from date/i), {
      target: { value: '2026-11-01' },
    })
    fireEvent.change(screen.getByLabelText(/to date/i), {
      target: { value: '2026-11-30' },
    })
    fireEvent.change(screen.getByLabelText(/sort order/i), {
      target: { value: 'asc' },
    })

    await waitFor(() => {
      const updatedJsonlUrl = new URL(
        screen.getByRole('link', { name: /export jsonl/i }).getAttribute('href')!,
        'http://localhost',
      )
      expect(updatedJsonlUrl.searchParams.get('format')).toBe('jsonl')
      expect(updatedJsonlUrl.searchParams.get('scope')).toBe('saran')
      expect(updatedJsonlUrl.searchParams.get('query')).toBe('air bersih')
      expect(updatedJsonlUrl.searchParams.get('feedId')).toBe('2')
      expect(updatedJsonlUrl.searchParams.get('persona')).toBe('nelayan')
      expect(updatedJsonlUrl.searchParams.get('from')).toBe('2026-11-01')
      expect(updatedJsonlUrl.searchParams.get('to')).toBe('2026-11-30')
      expect(updatedJsonlUrl.searchParams.get('sortOrder')).toBe('asc')
    })

    const updatedCsvUrl = new URL(
      screen.getByRole('link', { name: /export csv/i }).getAttribute('href')!,
      'http://localhost',
    )
    expect(updatedCsvUrl.searchParams.get('format')).toBe('csv')
    expect(updatedCsvUrl.searchParams.get('scope')).toBe('saran')
    expect(updatedCsvUrl.searchParams.get('query')).toBe('air bersih')
    expect(updatedCsvUrl.searchParams.get('feedId')).toBe('2')
    expect(updatedCsvUrl.searchParams.get('persona')).toBe('nelayan')
    expect(updatedCsvUrl.searchParams.get('from')).toBe('2026-11-01')
    expect(updatedCsvUrl.searchParams.get('to')).toBe('2026-11-30')
    expect(updatedCsvUrl.searchParams.get('sortOrder')).toBe('asc')

    fireEvent.click(screen.getByRole('button', { name: /clear filters/i }))

    await waitFor(() => {
      const resetCsvUrl = new URL(
        screen.getByRole('link', { name: /export csv/i }).getAttribute('href')!,
        'http://localhost',
      )
      expect(resetCsvUrl.searchParams.get('scope')).toBe('saran')
      expect(resetCsvUrl.searchParams.get('sortOrder')).toBe('desc')
      expect(resetCsvUrl.searchParams.get('query')).toBeNull()
      expect(resetCsvUrl.searchParams.get('feedId')).toBeNull()
      expect(resetCsvUrl.searchParams.get('persona')).toBeNull()
      expect(resetCsvUrl.searchParams.get('from')).toBeNull()
      expect(resetCsvUrl.searchParams.get('to')).toBeNull()
    })
  })
})
