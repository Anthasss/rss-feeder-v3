import '@testing-library/jest-dom/vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { Toaster } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Feed } from '@/db/schema'
import type {
  ListSaranResult,
  ManualSaranRecord,
  SaranListItem,
} from '@/server/saran-core'

const mockListSaranFn = vi.fn()
const mockDeleteSaranFn = vi.fn()
const mockShowErrorToast = vi.fn()

vi.mock('@/components/error-toast', () => ({
  showErrorToast: (message: string, options?: unknown) =>
    mockShowErrorToast(message, options),
}))

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (opts: Record<string, unknown>) => opts,
}))

vi.mock('@/server/feeds', () => ({
  listFeedsFn: () => Promise.resolve([]),
}))

vi.mock('@/server/saran', () => ({
  listSaranFn: (opts?: { data?: unknown }) => mockListSaranFn(opts?.data),
  listSaranPersonasFn: () => Promise.resolve([]),
  deleteSaranFn: (args: unknown) => mockDeleteSaranFn(args),
}))

import { parseSaranSearch, SaranPage } from './saran'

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
  overrides: Partial<Extract<ListSaranResult, { scope: 'generated' }>> = {},
): ListSaranResult {
  return {
    scope: 'generated',
    items,
    totalCount: items.length,
    page: 1,
    pageSize: 25,
    totalPages: items.length === 0 ? 0 : 1,
    ...overrides,
  }
}

function makeManualSaranItem(
  overrides: Partial<ManualSaranRecord> = {},
): ManualSaranRecord {
  return {
    id: 500,
    saran: 'Warga minta penerangan jalan diperbaiki.',
    createdAt: new Date('2026-11-15T10:30:00.000Z'),
    ...overrides,
  }
}

function makeManualSaranResult(
  items: ManualSaranRecord[],
  overrides: Partial<Extract<ListSaranResult, { scope: 'manual' }>> = {},
): ListSaranResult {
  return {
    scope: 'manual',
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
    mockDeleteSaranFn.mockReset()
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

    expect(screen.getByLabelText(/42 saran recorded/i)).toHaveTextContent('42')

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
      expect(mockListSaranFn).toHaveBeenCalledWith({
        scope: 'generated',
        page: 2,
      })
    })
    expect(
      await screen.findByText(/Showing 26–30 of 30 · Page 2 of 2/),
    ).toBeInTheDocument()
    expect(screen.getByText('Saran 26')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /previous/i })).toBeEnabled()
    expect(screen.getByRole('button', { name: /next/i })).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: /previous/i }))

    await waitFor(() => {
      expect(mockListSaranFn).toHaveBeenCalledWith({
        scope: 'generated',
        page: 1,
      })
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

  it('renders the generated/manual toggle with generated active by default and reports scope changes', () => {
    const onScopeChange = vi.fn()
    render(
      <SaranPage
        initialSaran={makeSaranResult([makeSaranItem()])}
        onScopeChange={onScopeChange}
      />,
    )

    const generated = screen.getByRole('button', { name: /^generated$/i })
    const manual = screen.getByRole('button', { name: /^manual$/i })
    expect(generated).toHaveAttribute('aria-pressed', 'true')
    expect(manual).toHaveAttribute('aria-pressed', 'false')

    fireEvent.click(manual)
    expect(onScopeChange).toHaveBeenCalledWith('manual')
  })

  it('renders manual Saran text and creation time with a date range but without Feed or Persona filters', () => {
    render(
      <SaranPage
        initialSaran={makeManualSaranResult([makeManualSaranItem()])}
        scope="manual"
        feeds={[makeFeed()]}
        personas={['guru']}
      />,
    )

    const table = screen.getByRole('table')
    expect(
      within(table)
        .getAllByRole('columnheader')
        .slice(1)
        .map((th) => th.textContent?.trim()),
    ).toEqual(['Saran', 'Created', 'Actions'])
    expect(
      within(table).getByRole('checkbox', {
        name: 'Select all Saran on this page',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Warga minta penerangan jalan diperbaiki.'),
    ).toBeInTheDocument()
    expect(screen.getByText('2026-11-15 18:30 GMT+8')).toBeInTheDocument()

    expect(screen.queryByLabelText(/^feed$/i)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/^persona$/i)).not.toBeInTheDocument()
    expect(screen.getByLabelText(/from date/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/to date/i)).toBeInTheDocument()
  })

  it('renders a manual empty state when no manual Saran match', () => {
    render(<SaranPage initialSaran={makeManualSaranResult([])} scope="manual" />)

    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(
      screen.getByText(/no manual saran records found/i),
    ).toBeInTheDocument()
  })

  it('searches manual Saran by keyword and date range and paginates while preserving them', async () => {
    const page1 = makeManualSaranResult([makeManualSaranItem({ id: 1 })], {
      totalCount: 30,
      page: 1,
      totalPages: 2,
    })
    mockListSaranFn.mockResolvedValue(page1)

    render(<SaranPage initialSaran={page1} scope="manual" />)

    fireEvent.change(screen.getByLabelText(/search saran/i), {
      target: { value: '  air  ' },
    })
    fireEvent.click(screen.getByRole('button', { name: /^search$/i }))

    await waitFor(() => {
      expect(mockListSaranFn).toHaveBeenCalledWith({
        scope: 'manual',
        query: 'air',
        page: 1,
      })
    })

    fireEvent.change(screen.getByLabelText(/from date/i), {
      target: { value: '2026-11-15' },
    })
    await waitFor(() => {
      expect(mockListSaranFn).toHaveBeenCalledWith({
        scope: 'manual',
        query: 'air',
        from: '2026-11-15',
        page: 1,
      })
    })

    fireEvent.change(screen.getByLabelText(/to date/i), {
      target: { value: '2026-11-16' },
    })
    await waitFor(() => {
      expect(mockListSaranFn).toHaveBeenCalledWith({
        scope: 'manual',
        query: 'air',
        from: '2026-11-15',
        to: '2026-11-16',
        page: 1,
      })
    })

    fireEvent.click(screen.getByRole('button', { name: /next/i }))
    await waitFor(() => {
      expect(mockListSaranFn).toHaveBeenCalledWith({
        scope: 'manual',
        query: 'air',
        from: '2026-11-15',
        to: '2026-11-16',
        page: 2,
      })
    })
  })

  it('shows a Saran created through the POST API in manual mode', () => {
    const created = makeManualSaranItem({
      id: 900,
      saran: 'Saran dari kotak saran app.',
      createdAt: new Date('2026-12-17T01:00:00.000Z'),
    })

    render(
      <SaranPage initialSaran={makeManualSaranResult([created])} scope="manual" />,
    )

    expect(screen.getByText('Saran dari kotak saran app.')).toBeInTheDocument()
    expect(screen.getByText('2026-12-17 09:00 GMT+8')).toBeInTheDocument()
  })

  it('renders a Delete action with an accessible label only in the Manual scope', () => {
    const { unmount } = render(
      <SaranPage initialSaran={makeSaranResult([makeSaranItem()])} />,
    )
    expect(
      screen.queryByRole('button', { name: /^delete saran:/i }),
    ).not.toBeInTheDocument()
    unmount()

    render(
      <SaranPage
        initialSaran={makeManualSaranResult([
          makeManualSaranItem({
            id: 500,
            saran: 'Warga minta penerangan jalan diperbaiki.',
          }),
        ])}
        scope="manual"
      />,
    )

    expect(
      screen.getByRole('button', {
        name: /^delete saran: warga minta penerangan jalan diperbaiki\.$/i,
      }),
    ).toBeInTheDocument()
  })

  it('opens a confirmation dialog with the Saran text and permanent-deletion warning, and cancels without deleting', () => {
    render(
      <SaranPage
        initialSaran={makeManualSaranResult([
          makeManualSaranItem({
            id: 500,
            saran: 'Warga minta lampu jalan diperbaiki.',
          }),
        ])}
        scope="manual"
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /^delete saran:/i }))

    const dialog = screen.getByRole('dialog', { name: /delete saran/i })
    expect(dialog).toHaveTextContent('Warga minta lampu jalan diperbaiki.')
    expect(dialog).toHaveTextContent(/cannot be undone/i)

    fireEvent.click(within(dialog).getByRole('button', { name: /cancel/i }))

    expect(
      screen.queryByRole('dialog', { name: /delete saran/i }),
    ).not.toBeInTheDocument()
    expect(mockDeleteSaranFn).not.toHaveBeenCalled()
  })

  it('focuses Cancel when the dialog opens and closes it on Escape without deleting', () => {
    render(
      <>
        <SaranPage
          initialSaran={makeManualSaranResult([makeManualSaranItem({ id: 500 })])}
          scope="manual"
        />
        <Toaster position="bottom-right" />
      </>,
    )

    fireEvent.click(screen.getByRole('button', { name: /^delete saran:/i }))
    const dialog = screen.getByRole('dialog', { name: /delete saran/i })
    expect(within(dialog).getByRole('button', { name: /cancel/i })).toHaveFocus()

    fireEvent.keyDown(document, { key: 'Escape' })

    expect(
      screen.queryByRole('dialog', { name: /delete saran/i }),
    ).not.toBeInTheDocument()
    expect(mockDeleteSaranFn).not.toHaveBeenCalled()
  })

  it('does not close on Escape while a delete is in flight', async () => {
    let resolveDelete: (value: unknown) => void = () => {}
    mockDeleteSaranFn.mockReturnValue(
      new Promise((resolve) => {
        resolveDelete = resolve
      }),
    )
    mockListSaranFn.mockResolvedValue(makeManualSaranResult([]))

    render(
      <>
        <SaranPage
          initialSaran={makeManualSaranResult([makeManualSaranItem({ id: 500 })])}
          scope="manual"
        />
        <Toaster position="bottom-right" />
      </>,
    )

    fireEvent.click(screen.getByRole('button', { name: /^delete saran:/i }))
    const dialog = screen.getByRole('dialog', { name: /delete saran/i })
    fireEvent.click(
      within(dialog).getByRole('button', { name: /delete saran/i }),
    )
    await within(dialog).findByRole('button', { name: /deleting/i })

    fireEvent.keyDown(document, { key: 'Escape' })

    expect(screen.getByRole('dialog', { name: /delete saran/i })).toBeInTheDocument()

    resolveDelete({ deletedIds: [500], missingIds: [] })
    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: /delete saran/i }),
      ).not.toBeInTheDocument()
    })
  })

  it('deletes the selected Saran and reloads the list with the active filters and updated header count', async () => {
    const initial = makeManualSaranResult(
      [makeManualSaranItem({ id: 500 })],
      { totalCount: 4 },
    )
    mockListSaranFn
      .mockResolvedValueOnce(
        makeManualSaranResult([makeManualSaranItem({ id: 500 })], {
          totalCount: 4,
        }),
      )
      .mockResolvedValueOnce(
        makeManualSaranResult([makeManualSaranItem({ id: 501 })], {
          totalCount: 3,
        }),
      )
    mockDeleteSaranFn.mockResolvedValue({ deletedIds: [500], missingIds: [] })

    render(
      <>
        <SaranPage initialSaran={initial} scope="manual" />
        <Toaster position="bottom-right" />
      </>,
    )

    fireEvent.change(screen.getByLabelText(/search saran/i), {
      target: { value: 'air' },
    })
    fireEvent.click(screen.getByRole('button', { name: /^search$/i }))
    await waitFor(() => {
      expect(mockListSaranFn).toHaveBeenCalledWith({
        scope: 'manual',
        query: 'air',
        page: 1,
      })
    })

    fireEvent.click(screen.getByRole('button', { name: /^delete saran:/i }))
    fireEvent.click(
      within(screen.getByRole('dialog', { name: /delete saran/i })).getByRole(
        'button',
        { name: /delete saran/i },
      ),
    )

    await waitFor(() => {
      expect(mockDeleteSaranFn).toHaveBeenCalledWith({ data: { ids: [500] } })
    })
    await waitFor(() => {
      expect(mockListSaranFn).toHaveBeenLastCalledWith({
        scope: 'manual',
        query: 'air',
        page: 1,
      })
    })
    expect(await screen.findByLabelText(/3 saran recorded/i)).toBeInTheDocument()
    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: /delete saran/i }),
      ).not.toBeInTheDocument()
    })
    expect(
      await screen.findByRole('status', { name: /saran deletion result/i }),
    ).toHaveTextContent('Deleted 1 Saran.')
  })

  it('shows a partial-result toast when some ids were already gone', async () => {
    mockListSaranFn.mockResolvedValue(
      makeManualSaranResult([], { totalCount: 0 }),
    )
    mockDeleteSaranFn.mockResolvedValue({ deletedIds: [], missingIds: [500] })

    render(
      <>
        <SaranPage
          initialSaran={makeManualSaranResult([makeManualSaranItem({ id: 500 })])}
          scope="manual"
        />
        <Toaster position="bottom-right" />
      </>,
    )

    fireEvent.click(screen.getByRole('button', { name: /^delete saran:/i }))
    fireEvent.click(
      within(screen.getByRole('dialog', { name: /delete saran/i })).getByRole(
        'button',
        { name: /delete saran/i },
      ),
    )

    expect(
      await screen.findByRole('status', { name: /saran deletion result/i }),
    ).toHaveTextContent('No Saran deleted. 1 was already gone.')
  })

  it('steps back to the previous page when deleting the only row on page 2', async () => {
    const page2 = makeManualSaranResult([makeManualSaranItem({ id: 500 })], {
      totalCount: 26,
      page: 2,
      totalPages: 2,
    })
    mockListSaranFn
      .mockResolvedValueOnce(
        makeManualSaranResult([], {
          totalCount: 25,
          page: 2,
          totalPages: 1,
        }),
      )
      .mockResolvedValueOnce(
        makeManualSaranResult([makeManualSaranItem({ id: 501 })], {
          totalCount: 25,
          page: 1,
          totalPages: 1,
        }),
      )
    mockDeleteSaranFn.mockResolvedValue({ deletedIds: [500], missingIds: [] })

    render(<SaranPage initialSaran={page2} scope="manual" />)

    fireEvent.click(screen.getByRole('button', { name: /^delete saran:/i }))
    fireEvent.click(
      within(screen.getByRole('dialog', { name: /delete saran/i })).getByRole(
        'button',
        { name: /delete saran/i },
      ),
    )

    await waitFor(() => {
      expect(mockListSaranFn).toHaveBeenCalledWith({
        scope: 'manual',
        page: 1,
      })
    })
  })

  it('steps back to page 1 when the reloaded page 2 is empty after a delete reported the row as already gone', async () => {
    const page2 = makeManualSaranResult(
      [makeManualSaranItem({ id: 500, saran: 'Satu-satunya saran.' })],
      { totalCount: 26, page: 2, totalPages: 2 },
    )
    const emptyPage2 = makeManualSaranResult([], {
      totalCount: 25,
      page: 2,
      totalPages: 1,
    })
    const page1 = makeManualSaranResult(
      [makeManualSaranItem({ id: 501, saran: 'Saran halaman satu.' })],
      { totalCount: 25, page: 1, totalPages: 1 },
    )

    mockListSaranFn
      .mockResolvedValueOnce(emptyPage2)
      .mockResolvedValueOnce(page1)
    mockDeleteSaranFn.mockResolvedValue({ deletedIds: [], missingIds: [500] })

    render(<SaranPage initialSaran={page2} scope="manual" />)

    fireEvent.click(screen.getByRole('button', { name: /^delete saran:/i }))
    fireEvent.click(
      within(screen.getByRole('dialog', { name: /delete saran/i })).getByRole(
        'button',
        { name: /delete saran/i },
      ),
    )

    await waitFor(() => {
      expect(mockListSaranFn).toHaveBeenLastCalledWith({
        scope: 'manual',
        page: 1,
      })
    })
    expect(await screen.findByText('Saran halaman satu.')).toBeInTheDocument()
  })

  it('stays on page 2 when a partial batch delete still leaves rows on the reloaded page', async () => {
    const page2 = makeManualSaranResult(
      [
        makeManualSaranItem({ id: 500, saran: 'Saran pertama.' }),
        makeManualSaranItem({ id: 501, saran: 'Saran kedua.' }),
      ],
      { totalCount: 27, page: 2, totalPages: 2 },
    )
    const page2AfterDelete = makeManualSaranResult(
      [makeManualSaranItem({ id: 502, saran: 'Saran tersisa.' })],
      { totalCount: 26, page: 2, totalPages: 2 },
    )

    mockListSaranFn.mockResolvedValueOnce(page2AfterDelete)
    mockDeleteSaranFn.mockResolvedValue({
      deletedIds: [500],
      missingIds: [501],
    })

    render(<SaranPage initialSaran={page2} scope="manual" />)

    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Select Saran: Saran pertama.' }),
    )
    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Select Saran: Saran kedua.' }),
    )
    fireEvent.click(screen.getByRole('button', { name: /delete \d+ selected saran/i }))
    fireEvent.click(
      within(screen.getByRole('dialog', { name: /delete saran/i })).getByRole(
        'button',
        { name: /^delete 2 saran$/i },
      ),
    )

    await waitFor(() => {
      expect(mockListSaranFn).toHaveBeenLastCalledWith({
        scope: 'manual',
        page: 2,
      })
    })
    expect(mockListSaranFn).not.toHaveBeenCalledWith({
      scope: 'manual',
      page: 1,
    })
    expect(await screen.findByText('Saran tersisa.')).toBeInTheDocument()
  })

  it('reloads the same page with the active filters when other rows remain after a delete', async () => {
    const page1 = makeManualSaranResult(
      Array.from({ length: 25 }, (_, index) =>
        makeManualSaranItem({ id: index + 1 }),
      ),
      { totalCount: 27, page: 1, totalPages: 2 },
    )
    const page2 = makeManualSaranResult(
      [
        makeManualSaranItem({ id: 500, saran: 'Saran pertama.' }),
        makeManualSaranItem({ id: 501, saran: 'Saran kedua.' }),
      ],
      { totalCount: 27, page: 2, totalPages: 2 },
    )
    const page2AfterDelete = makeManualSaranResult(
      [makeManualSaranItem({ id: 501, saran: 'Saran kedua.' })],
      { totalCount: 26, page: 2, totalPages: 2 },
    )

    mockListSaranFn
      .mockResolvedValueOnce(page1)
      .mockResolvedValueOnce(page1)
      .mockResolvedValueOnce(page1)
      .mockResolvedValueOnce(page2)
      .mockResolvedValueOnce(page2AfterDelete)
    mockDeleteSaranFn.mockResolvedValue({ deletedIds: [500], missingIds: [] })

    render(<SaranPage initialSaran={page1} scope="manual" />)

    fireEvent.change(screen.getByLabelText(/search saran/i), {
      target: { value: 'air' },
    })
    fireEvent.click(screen.getByRole('button', { name: /^search$/i }))
    fireEvent.change(screen.getByLabelText(/from date/i), {
      target: { value: '2026-11-01' },
    })
    fireEvent.change(screen.getByLabelText(/to date/i), {
      target: { value: '2026-11-30' },
    })

    await waitFor(() => {
      expect(mockListSaranFn).toHaveBeenLastCalledWith({
        scope: 'manual',
        query: 'air',
        from: '2026-11-01',
        to: '2026-11-30',
        page: 1,
      })
    })

    fireEvent.click(screen.getByRole('button', { name: /next/i }))
    expect(
      await screen.findByText(/Showing 26–27 of 27 · Page 2 of 2/),
    ).toBeInTheDocument()

    fireEvent.click(
      screen.getByRole('button', { name: /^delete saran: saran pertama\.$/i }),
    )
    fireEvent.click(
      within(screen.getByRole('dialog', { name: /delete saran/i })).getByRole(
        'button',
        { name: /delete saran/i },
      ),
    )

    await waitFor(() => {
      expect(mockListSaranFn).toHaveBeenLastCalledWith({
        scope: 'manual',
        query: 'air',
        from: '2026-11-01',
        to: '2026-11-30',
        page: 2,
      })
    })
    expect(await screen.findByLabelText(/26 saran recorded/i)).toBeInTheDocument()
    expect(
      screen.getByText(/Showing 26–26 of 26 · Page 2 of 2/),
    ).toBeInTheDocument()
    expect(screen.getByText('Saran kedua.')).toBeInTheDocument()
  })

  it('steps back to the previous page with the active filters and refreshes the header and footer when the page empties', async () => {
    const page1 = makeManualSaranResult(
      Array.from({ length: 25 }, (_, index) =>
        makeManualSaranItem({ id: index + 1 }),
      ),
      { totalCount: 26, page: 1, totalPages: 2 },
    )
    const page2 = makeManualSaranResult(
      [makeManualSaranItem({ id: 500, saran: 'Satu-satunya saran.' })],
      { totalCount: 26, page: 2, totalPages: 2 },
    )
    const page1AfterDelete = makeManualSaranResult(
      Array.from({ length: 25 }, (_, index) =>
        makeManualSaranItem({ id: index + 1 }),
      ),
      { totalCount: 25, page: 1, totalPages: 1 },
    )

    mockListSaranFn
      .mockResolvedValueOnce(page1)
      .mockResolvedValueOnce(page1)
      .mockResolvedValueOnce(page1)
      .mockResolvedValueOnce(page2)
      .mockResolvedValueOnce(
        makeManualSaranResult([], {
          totalCount: 25,
          page: 2,
          totalPages: 1,
        }),
      )
      .mockResolvedValueOnce(page1AfterDelete)
    mockDeleteSaranFn.mockResolvedValue({ deletedIds: [500], missingIds: [] })

    render(<SaranPage initialSaran={page1} scope="manual" />)

    fireEvent.change(screen.getByLabelText(/search saran/i), {
      target: { value: 'air' },
    })
    fireEvent.click(screen.getByRole('button', { name: /^search$/i }))
    fireEvent.change(screen.getByLabelText(/from date/i), {
      target: { value: '2026-11-01' },
    })
    fireEvent.change(screen.getByLabelText(/to date/i), {
      target: { value: '2026-11-30' },
    })

    await waitFor(() => {
      expect(mockListSaranFn).toHaveBeenLastCalledWith({
        scope: 'manual',
        query: 'air',
        from: '2026-11-01',
        to: '2026-11-30',
        page: 1,
      })
    })

    fireEvent.click(screen.getByRole('button', { name: /next/i }))
    expect(
      await screen.findByText(/Showing 26–26 of 26 · Page 2 of 2/),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /^delete saran:/i }))
    fireEvent.click(
      within(screen.getByRole('dialog', { name: /delete saran/i })).getByRole(
        'button',
        { name: /delete saran/i },
      ),
    )

    await waitFor(() => {
      expect(mockListSaranFn).toHaveBeenLastCalledWith({
        scope: 'manual',
        query: 'air',
        from: '2026-11-01',
        to: '2026-11-30',
        page: 1,
      })
    })
    expect(await screen.findByLabelText(/25 saran recorded/i)).toBeInTheDocument()
    expect(
      screen.getByText(/Showing 1–25 of 25 · Page 1 of 1/),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /previous/i })).toBeDisabled()
  })

  it('shows a failed delete inside the dialog and keeps it open', async () => {
    mockDeleteSaranFn.mockRejectedValue(new Error('Saran deletion failed'))

    render(
      <>
        <SaranPage
          initialSaran={makeManualSaranResult([makeManualSaranItem({ id: 500 })])}
          scope="manual"
        />
        <Toaster position="bottom-right" />
      </>,
    )

    fireEvent.click(screen.getByRole('button', { name: /^delete saran:/i }))
    const dialog = screen.getByRole('dialog', { name: /delete saran/i })
    fireEvent.click(
      within(dialog).getByRole('button', { name: /delete saran/i }),
    )

    await waitFor(() => {
      expect(mockShowErrorToast).toHaveBeenCalledWith(
        'Saran deletion failed',
        expect.objectContaining({ id: 'delete-saran-error' }),
      )
    })
    expect(screen.getByRole('dialog', { name: /delete saran/i })).toBeInTheDocument()
    expect(mockListSaranFn).not.toHaveBeenCalled()
  })

  it('disables the dialog buttons and shows a deleting state while the delete is in flight', async () => {
    let resolveDelete: (value: unknown) => void = () => {}
    mockDeleteSaranFn.mockReturnValue(
      new Promise((resolve) => {
        resolveDelete = resolve
      }),
    )
    mockListSaranFn.mockResolvedValue(
      makeManualSaranResult([makeManualSaranItem({ id: 501 })]),
    )

    render(
      <>
        <SaranPage
          initialSaran={makeManualSaranResult([makeManualSaranItem({ id: 500 })])}
          scope="manual"
        />
        <Toaster position="bottom-right" />
      </>,
    )

    fireEvent.click(screen.getByRole('button', { name: /^delete saran:/i }))
    const dialog = screen.getByRole('dialog', { name: /delete saran/i })
    fireEvent.click(
      within(dialog).getByRole('button', { name: /delete saran/i }),
    )

    const deletingButton = await within(dialog).findByRole('button', {
      name: /deleting/i,
    })
    expect(deletingButton).toBeDisabled()
    expect(within(dialog).getByRole('button', { name: /cancel/i })).toBeDisabled()
    expect(mockDeleteSaranFn).toHaveBeenCalledTimes(1)

    resolveDelete({ deletedIds: [500], missingIds: [] })
    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: /delete saran/i }),
      ).not.toBeInTheDocument()
    })
  })

  it('replaces the table with a spinner until the post-delete list refresh finishes', async () => {
    let resolveList: (value: ListSaranResult) => void = () => {}
    mockDeleteSaranFn.mockResolvedValue({ deletedIds: [500], missingIds: [] })
    mockListSaranFn.mockReturnValue(
      new Promise<ListSaranResult>((resolve) => {
        resolveList = resolve
      }),
    )

    render(
      <>
        <SaranPage
          initialSaran={makeManualSaranResult([makeManualSaranItem({ id: 500 })])}
          scope="manual"
        />
        <Toaster position="bottom-right" />
      </>,
    )

    fireEvent.click(screen.getByRole('button', { name: /^delete saran:/i }))
    fireEvent.click(
      within(screen.getByRole('dialog', { name: /delete saran/i })).getByRole(
        'button',
        { name: /delete saran/i },
      ),
    )

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: /delete saran/i }),
      ).not.toBeInTheDocument()
    })
    // The table is replaced by a spinner while the post-delete refresh runs.
    expect(
      screen.getByRole('status', { name: /loading saran/i }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /^delete saran:/i }),
    ).not.toBeInTheDocument()

    resolveList(makeManualSaranResult([makeManualSaranItem({ id: 501 })]))

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /^delete saran:/i }),
      ).toBeEnabled()
    })
  })

  it('renders row checkboxes and the batch delete action in the Manual scope and clears the selection', () => {
    render(
      <>
        <SaranPage
          initialSaran={makeManualSaranResult([
            makeManualSaranItem({ id: 500, saran: 'Saran pertama.' }),
            makeManualSaranItem({ id: 501, saran: 'Saran kedua.' }),
          ])}
          scope="manual"
        />
        <Toaster position="bottom-right" />
      </>,
    )

    expect(screen.getAllByRole('checkbox')).toHaveLength(3)
    expect(
      screen.getByRole('checkbox', { name: 'Select all Saran on this page' }),
    ).toBeInTheDocument()

    const firstRow = screen.getByRole('checkbox', {
      name: 'Select Saran: Saran pertama.',
    })
    fireEvent.click(firstRow)

    expect(
      screen.getByRole('button', { name: /^delete 1 selected saran$/i }),
    ).toBeInTheDocument()
    fireEvent.click(firstRow)
    expect(
      screen.queryByRole('button', { name: /^delete 1 selected saran$/i }),
    ).not.toBeInTheDocument()
  })

  it('selects every row on the page with the header checkbox and clears them again', () => {
    render(
      <>
        <SaranPage
          initialSaran={makeManualSaranResult([
            makeManualSaranItem({ id: 500, saran: 'Saran pertama.' }),
            makeManualSaranItem({ id: 501, saran: 'Saran kedua.' }),
          ])}
          scope="manual"
        />
        <Toaster position="bottom-right" />
      </>,
    )

    const selectAll = () =>
      screen.getByRole('checkbox', { name: 'Select all Saran on this page' })

    fireEvent.click(selectAll())
    expect(
      screen.getByRole('button', { name: /^delete 2 selected saran$/i }),
    ).toBeInTheDocument()
    expect(selectAll()).toBeChecked()

    fireEvent.click(selectAll())
    expect(
      screen.queryByRole('button', { name: /^delete 2 selected saran$/i }),
    ).not.toBeInTheDocument()
    expect(selectAll()).not.toBeChecked()
  })

  it('shows the header checkbox indeterminate for partial selection and keeps it in sync with row toggles', () => {
    render(
      <>
        <SaranPage
          initialSaran={makeManualSaranResult([
            makeManualSaranItem({ id: 500, saran: 'Saran pertama.' }),
            makeManualSaranItem({ id: 501, saran: 'Saran kedua.' }),
          ])}
          scope="manual"
        />
        <Toaster position="bottom-right" />
      </>,
    )

    const selectAll = () =>
      screen.getByRole('checkbox', { name: 'Select all Saran on this page' })
    const rowCheckbox = (saran: string) =>
      screen.getByRole('checkbox', { name: `Select Saran: ${saran}` })

    fireEvent.click(rowCheckbox('Saran pertama.'))
    expect(selectAll()).toBePartiallyChecked()

    fireEvent.click(rowCheckbox('Saran kedua.'))
    expect(selectAll()).toBeChecked()

    fireEvent.click(rowCheckbox('Saran pertama.'))
    expect(selectAll()).toBePartiallyChecked()

    fireEvent.click(rowCheckbox('Saran kedua.'))
    expect(selectAll()).not.toBeChecked()
    expect(selectAll()).not.toBePartiallyChecked()
  })

  it('unchecks the header checkbox when the page changes', async () => {
    const page1 = makeManualSaranResult(
      [makeManualSaranItem({ id: 500, saran: 'Saran pertama.' })],
      { totalCount: 2, page: 1, totalPages: 2 },
    )
    mockListSaranFn.mockResolvedValue(
      makeManualSaranResult(
        [makeManualSaranItem({ id: 501, saran: 'Saran kedua.' })],
        { totalCount: 2, page: 2, totalPages: 2 },
      ),
    )

    render(<SaranPage initialSaran={page1} scope="manual" />)

    const selectAll = () =>
      screen.getByRole('checkbox', { name: 'Select all Saran on this page' })

    fireEvent.click(selectAll())
    expect(selectAll()).toBeChecked()

    fireEvent.click(screen.getByRole('button', { name: /next/i }))

    await waitFor(() => {
      expect(selectAll()).not.toBeChecked()
    })
    expect(selectAll()).not.toBePartiallyChecked()
  })

  it('batch deletes the selected Saran with the unified delete function and shows the success toast', async () => {
    mockListSaranFn.mockResolvedValue(
      makeManualSaranResult([], { totalCount: 0 }),
    )
    mockDeleteSaranFn.mockResolvedValue({
      deletedIds: [500, 501],
      missingIds: [],
    })

    render(
      <>
        <SaranPage
          initialSaran={makeManualSaranResult([
            makeManualSaranItem({ id: 500, saran: 'Saran pertama.' }),
            makeManualSaranItem({ id: 501, saran: 'Saran kedua.' }),
          ])}
          scope="manual"
        />
        <Toaster position="bottom-right" />
      </>,
    )

    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Select Saran: Saran pertama.' }),
    )
    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Select Saran: Saran kedua.' }),
    )
    fireEvent.click(screen.getByRole('button', { name: /delete \d+ selected saran/i }))

    const dialog = screen.getByRole('dialog', { name: /delete saran/i })
    expect(dialog).toHaveTextContent(
      'Are you sure you want to delete 2 Saran?',
    )
    fireEvent.click(
      within(dialog).getByRole('button', { name: /^delete 2 saran$/i }),
    )

    await waitFor(() => {
      expect(mockDeleteSaranFn).toHaveBeenCalledWith({
        data: { ids: [500, 501] },
      })
    })
    expect(
      await screen.findByRole('status', { name: /saran deletion result/i }),
    ).toHaveTextContent('Deleted 2 Saran.')
    expect(
      screen.queryByRole('button', { name: /^delete 2 selected saran$/i }),
    ).not.toBeInTheDocument()
  })

  it('shows a partial-result toast after a batch delete when some ids were already gone', async () => {
    mockListSaranFn.mockResolvedValue(
      makeManualSaranResult([], { totalCount: 0 }),
    )
    mockDeleteSaranFn.mockResolvedValue({
      deletedIds: [500],
      missingIds: [501],
    })

    render(
      <>
        <SaranPage
          initialSaran={makeManualSaranResult([
            makeManualSaranItem({ id: 500, saran: 'Saran pertama.' }),
            makeManualSaranItem({ id: 501, saran: 'Saran kedua.' }),
          ])}
          scope="manual"
        />
        <Toaster position="bottom-right" />
      </>,
    )

    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Select Saran: Saran pertama.' }),
    )
    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Select Saran: Saran kedua.' }),
    )
    fireEvent.click(screen.getByRole('button', { name: /delete \d+ selected saran/i }))
    fireEvent.click(
      within(screen.getByRole('dialog', { name: /delete saran/i })).getByRole(
        'button',
        { name: /^delete 2 saran$/i },
      ),
    )

    expect(
      await screen.findByRole('status', { name: /saran deletion result/i }),
    ).toHaveTextContent('Deleted 1 of 2 Saran. 1 was already gone.')
  })

  it('disables checkboxes, row Delete, and the batch delete action while a batch delete is in flight', async () => {
    let resolveDelete: (value: unknown) => void = () => {}
    mockDeleteSaranFn.mockReturnValue(
      new Promise((resolve) => {
        resolveDelete = resolve
      }),
    )
    mockListSaranFn.mockResolvedValue(
      makeManualSaranResult([], { totalCount: 0 }),
    )

    render(
      <>
        <SaranPage
          initialSaran={makeManualSaranResult([
            makeManualSaranItem({ id: 500, saran: 'Saran pertama.' }),
            makeManualSaranItem({ id: 501, saran: 'Saran kedua.' }),
          ])}
          scope="manual"
        />
        <Toaster position="bottom-right" />
      </>,
    )

    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Select Saran: Saran pertama.' }),
    )
    fireEvent.click(screen.getByRole('button', { name: /delete \d+ selected saran/i }))

    for (const checkbox of screen.getAllByRole('checkbox')) {
      expect(checkbox).toBeDisabled()
    }
    expect(
      screen.getByRole('checkbox', { name: 'Select all Saran on this page' }),
    ).toBeDisabled()
    expect(
      screen.getByRole('button', { name: /delete \d+ selected saran/i }),
    ).toBeDisabled()

    const dialog = screen.getByRole('dialog', { name: /delete saran/i })
    fireEvent.click(
      within(dialog).getByRole('button', { name: /^delete saran$/i }),
    )
    await within(dialog).findByRole('button', { name: /deleting/i })

    expect(screen.getAllByRole('checkbox')[0]).toBeDisabled()
    expect(
      screen.getAllByRole('button', { name: /^delete saran:/i })[0],
    ).toBeDisabled()

    resolveDelete({ deletedIds: [500], missingIds: [] })
    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: /delete saran/i }),
      ).not.toBeInTheDocument()
    })
  })

  it('clears the selection when the list reloads from pagination or a search', async () => {
    const page1 = makeManualSaranResult(
      [
        makeManualSaranItem({ id: 500, saran: 'Saran pertama.' }),
        makeManualSaranItem({ id: 501, saran: 'Saran kedua.' }),
      ],
      { totalCount: 30, page: 1, totalPages: 2 },
    )
    mockListSaranFn.mockResolvedValue(page1)

    render(<SaranPage initialSaran={page1} scope="manual" />)

    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Select Saran: Saran pertama.' }),
    )
    expect(
      screen.getByRole('button', { name: /^delete 1 selected saran$/i }),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /next/i }))
    await waitFor(() => {
      expect(
        screen.queryByRole('button', { name: /^delete 1 selected saran$/i }),
      ).not.toBeInTheDocument()
    })

    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Select Saran: Saran pertama.' }),
    )
    fireEvent.change(screen.getByLabelText(/search saran/i), {
      target: { value: 'air' },
    })
    fireEvent.click(screen.getByRole('button', { name: /^search$/i }))

    await waitFor(() => {
      expect(
        screen.queryByRole('button', { name: /^delete 1 selected saran$/i }),
      ).not.toBeInTheDocument()
    })
  })

  it('steps back a page after a batch delete empties the page', async () => {
    const page2 = makeManualSaranResult(
      [makeManualSaranItem({ id: 500, saran: 'Satu-satunya saran.' })],
      { totalCount: 26, page: 2, totalPages: 2 },
    )
    mockListSaranFn
      .mockResolvedValueOnce(
        makeManualSaranResult([], {
          totalCount: 25,
          page: 2,
          totalPages: 1,
        }),
      )
      .mockResolvedValueOnce(
        makeManualSaranResult([makeManualSaranItem({ id: 501 })], {
          totalCount: 25,
          page: 1,
          totalPages: 1,
        }),
      )
    mockDeleteSaranFn.mockResolvedValue({ deletedIds: [500], missingIds: [] })

    render(<SaranPage initialSaran={page2} scope="manual" />)

    fireEvent.click(
      screen.getByRole('checkbox', {
        name: 'Select Saran: Satu-satunya saran.',
      }),
    )
    fireEvent.click(screen.getByRole('button', { name: /delete \d+ selected saran/i }))
    fireEvent.click(
      within(screen.getByRole('dialog', { name: /delete saran/i })).getByRole(
        'button',
        { name: /^delete saran$/i },
      ),
    )

    await waitFor(() => {
      expect(mockListSaranFn).toHaveBeenCalledWith({
        scope: 'manual',
        page: 1,
      })
    })
  })

  it('removes a row from the selection when it is deleted individually', async () => {
    mockListSaranFn.mockResolvedValue(
      makeManualSaranResult([
        makeManualSaranItem({ id: 501, saran: 'Saran kedua.' }),
      ]),
    )
    mockDeleteSaranFn.mockResolvedValue({ deletedIds: [500], missingIds: [] })

    render(
      <>
        <SaranPage
          initialSaran={makeManualSaranResult([
            makeManualSaranItem({ id: 500, saran: 'Saran pertama.' }),
            makeManualSaranItem({ id: 501, saran: 'Saran kedua.' }),
          ])}
          scope="manual"
        />
        <Toaster position="bottom-right" />
      </>,
    )

    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Select Saran: Saran pertama.' }),
    )
    expect(
      screen.getByRole('button', { name: /^delete 1 selected saran$/i }),
    ).toBeInTheDocument()
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Delete Saran: Saran pertama.',
      }),
    )
    fireEvent.click(
      within(screen.getByRole('dialog', { name: /delete saran/i })).getByRole(
        'button',
        { name: /^delete saran$/i },
      ),
    )

    await waitFor(() => {
      expect(
        screen.queryByRole('button', { name: /^delete 1 selected saran$/i }),
      ).not.toBeInTheDocument()
    })
    expect(
      screen.getByRole('checkbox', { name: 'Select all Saran on this page' }),
    ).not.toBeChecked()
  })

  it('renders searchbar, Feed, and Persona controls without From/To dates, Sort Order, or Clear filters by default', () => {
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

    expect(screen.queryByLabelText(/from date/i)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/to date/i)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/sort order/i)).not.toBeInTheDocument()

    expect(
      screen.queryByRole('button', { name: /clear filters/i }),
    ).not.toBeInTheDocument()
  })

  it('submits search, applies Feed and Persona filters, resets to page 1, and preserves filters across pagination', async () => {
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
        scope: 'generated',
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
        scope: 'generated',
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
        scope: 'generated',
        query: 'air bersih',
        feedId: 2,
        persona: 'nelayan',
        page: 1,
      })
    })

    // 4. Pagination preserves active filters
    fireEvent.click(screen.getByRole('button', { name: /next/i }))
    await waitFor(() => {
      expect(mockListSaranFn).toHaveBeenCalledWith({
        scope: 'generated',
        query: 'air bersih',
        feedId: 2,
        persona: 'nelayan',
        page: 2,
      })
    })
  })

  it('shows Clear filters when search, Feed, or Persona differs from defaults and resets them', async () => {
    const defaultResult = makeSaranResult([makeSaranItem()])
    mockListSaranFn.mockResolvedValue(defaultResult)

    render(
      <SaranPage
        initialSaran={defaultResult}
        feeds={[makeFeed({ id: 1, title: 'Pos Kupang' })]}
        personas={['guru']}
      />,
    )

    const searchInput = screen.getByLabelText(
      /search saran/i,
    ) as HTMLInputElement
    const feedSelect = screen.getByLabelText(/^feed$/i) as HTMLSelectElement
    const personaSelect = screen.getByLabelText(
      /^persona$/i,
    ) as HTMLSelectElement

    // Whitespace-only search does not show Clear filters
    fireEvent.change(searchInput, { target: { value: '   ' } })
    expect(
      screen.queryByRole('button', { name: /clear filters/i }),
    ).not.toBeInTheDocument()

    // Selecting Feed shows Clear filters, and Clear filters resets it
    fireEvent.change(feedSelect, { target: { value: '1' } })
    await waitFor(() => {
      expect(mockListSaranFn).toHaveBeenCalledWith({
        scope: 'generated',
        feedId: 1,
        page: 1,
      })
    })
    expect(
      screen.getByRole('button', { name: /clear filters/i }),
    ).toBeInTheDocument()

    // Also set search and Persona
    fireEvent.change(searchInput, { target: { value: 'air bersih' } })
    fireEvent.change(personaSelect, { target: { value: 'guru' } })
    await waitFor(() => {
      expect(mockListSaranFn).toHaveBeenCalledWith({
        scope: 'generated',
        feedId: 1,
        persona: 'guru',
        page: 1,
      })
    })

    fireEvent.click(screen.getByRole('button', { name: /clear filters/i }))

    await waitFor(() => {
      expect(mockListSaranFn).toHaveBeenLastCalledWith({
        scope: 'generated',
        page: 1,
      })
    })
    expect(
      screen.queryByRole('button', { name: /clear filters/i }),
    ).not.toBeInTheDocument()
    expect(searchInput.value).toBe('')
    expect(feedSelect.value).toBe('')
    expect(personaSelect.value).toBe('')
  })

  it('does not render Export CSV or Export JSONL controls in the header', () => {
    const defaultResult = makeSaranResult([makeSaranItem()])

    render(<SaranPage initialSaran={defaultResult} />)

    expect(
      screen.queryByRole('link', { name: /export csv/i }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: /export jsonl/i }),
    ).not.toBeInTheDocument()
  })

  it('displays an error alert when loading Saran fails', async () => {
    mockListSaranFn.mockRejectedValueOnce(new Error('Database timeout'))

    render(<SaranPage initialSaran={makeSaranResult([makeSaranItem()])} />)

    fireEvent.click(screen.getByRole('button', { name: /^search$/i }))

    await waitFor(() => {
      expect(mockShowErrorToast).toHaveBeenCalledWith(
        'Database timeout',
        expect.objectContaining({ id: 'saran-load-error' }),
      )
    })
  })
})

describe('parseSaranSearch', () => {
  it('defaults to generated and keeps only the manual scope in URL state', () => {
    expect(parseSaranSearch({})).toEqual({})
    expect(parseSaranSearch({ scope: 'generated' })).toEqual({})
    expect(parseSaranSearch({ scope: 'manual' })).toEqual({ scope: 'manual' })
    expect(parseSaranSearch({ scope: 'unknown' })).toEqual({})
  })
})
