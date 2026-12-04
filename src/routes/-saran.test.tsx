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
import type { ListSaranResult, SaranListItem } from '@/server/saran-core'

const mockListSaranFn = vi.fn()

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (opts: Record<string, unknown>) => opts,
}))

vi.mock('@/server/saran', () => ({
  listSaranFn: (opts?: { data?: unknown }) => mockListSaranFn(opts?.data),
}))

import { SaranPage } from './saran'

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

  it('renders the Saran header, subtitle, total count, and 7-column read-only table with GMT+8 timestamps', () => {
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
      'Feed',
      'Article',
      'Persona',
      'Masalah',
      'Saran',
      'Bukti Kutipan',
      'Created',
    ])

    const rows = within(table).getAllByRole('row')
    expect(rows).toHaveLength(2)

    const dataRow = rows[1]!
    expect(dataRow).toHaveTextContent('Pos Kupang')
    expect(dataRow).toHaveTextContent('mahasiswa yang santai')
    expect(dataRow).toHaveTextContent('Masalah air bersih di Desa Oelbubuk.')
    expect(dataRow).toHaveTextContent('Bangun bak penampung air bersih.')
    expect(dataRow).toHaveTextContent('kesulitan air bersih sejak Agustus')
    expect(dataRow).toHaveTextContent('2026-11-15 18:30 GMT+8')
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

  it('links Article title to external URL when articleUrl is present and renders plain text otherwise', () => {
    render(
      <SaranPage
        initialSaran={makeSaranResult([
          makeSaranItem({
            id: 1,
            articleTitle: 'Linked Article',
            articleUrl: 'https://news.example.com/linked',
          }),
          makeSaranItem({
            id: 2,
            articleTitle: 'Unlinked Article',
            articleUrl: null,
          }),
        ])}
      />,
    )

    const link = screen.getByRole('link', { name: 'Linked Article' })
    expect(link).toHaveAttribute('href', 'https://news.example.com/linked')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')

    expect(
      screen.queryByRole('link', { name: 'Unlinked Article' }),
    ).not.toBeInTheDocument()
    expect(screen.getByText('Unlinked Article')).toBeInTheDocument()
  })

  it('supports server-side pagination with Showing X–Y of Z · Page P of T and Previous/Next buttons', async () => {
    const page1Items = Array.from({ length: 25 }, (_, index) =>
      makeSaranItem({
        id: index + 1,
        articleTitle: `Article ${index + 1}`,
      }),
    )
    const page2Items = Array.from({ length: 5 }, (_, index) =>
      makeSaranItem({
        id: 26 + index,
        articleTitle: `Article ${26 + index}`,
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
    expect(screen.getByText('Article 26')).toBeInTheDocument()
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
})
