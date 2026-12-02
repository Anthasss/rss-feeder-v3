import { describe, expect, it, vi } from 'vitest'
import {
  MAX_ARTICLE_INPUT_CHARS,
  scrapeArticleText,
} from './article-scraper'
import type { FetchLike } from './feed-fetcher'

describe('scrapeArticleText', () => {
  it('extracts paragraph text (> 40 chars) while stripping non-content tags', async () => {
    const html = `
      <html>
        <head>
          <style>.hidden { display: none; }</style>
          <script>console.log("ignore me script content that is definitely longer than forty characters");</script>
        </head>
        <body>
          <nav><p>Home News Sports Politics Opinion Contact Us Subscribe Today</p></nav>
          <article>
            <p>Short lead.</p>
            <p>Warga Desa Oelbubuk di Kecamatan Mollo Tengah mengeluhkan sulitnya akses air bersih sejak bulan Agustus lalu.</p>
            <aside><p>Baca juga: Berita populer lainnya yang tidak relevan dengan isi artikel utama.</p></aside>
            <p>Mereka harus berjalan sejauh tiga kilometer ke sumber air terdekat setiap pagi demi memenuhi kebutuhan rumah tangga.</p>
          </article>
          <footer><p>Copyright 2026 Media Berita Indonesia. All rights reserved everywhere.</p></footer>
          <noscript><p>Please enable JavaScript to view the comments powered by our platform.</p></noscript>
        </body>
      </html>
    `

    const fetchMock: FetchLike = vi.fn(async () => {
      return new Response(html, {
        status: 200,
        headers: { 'content-type': 'text/html' },
      })
    })

    const result = await scrapeArticleText(
      {
        url: 'https://news.example.com/oelbubuk-air-bersih',
        contentText: 'Short RSS summary',
      },
      { fetch: fetchMock },
    )

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(result).toContain('Warga Desa Oelbubuk')
    expect(result).toContain('tiga kilometer')
    expect(result).not.toContain('Short lead.')
    expect(result).not.toContain('ignore me script')
    expect(result).not.toContain('Subscribe Today')
    expect(result).not.toContain('Baca juga')
    expect(result).not.toContain('Copyright 2026')
    expect(result).not.toContain('enable JavaScript')
  })

  it('caps extracted text at 6000 characters', async () => {
    const longParagraph = 'Warga mengeluhkan kerusakan jalan utama di kabupaten tersebut. '.repeat(
      150,
    )
    const html = `<html><body><article><p>${longParagraph}</p></article></body></html>`

    const fetchMock: FetchLike = vi.fn(async () => {
      return new Response(html, { status: 200 })
    })

    const result = await scrapeArticleText(
      {
        url: 'https://news.example.com/long-article',
        contentText: 'Fallback',
      },
      { fetch: fetchMock },
    )

    expect(result.length).toBe(MAX_ARTICLE_INPUT_CHARS)
  })

  it('falls back to contentText when url is SSRF-blocked without calling fetch', async () => {
    const fetchMock: FetchLike = vi.fn()

    const result = await scrapeArticleText(
      {
        url: 'http://127.0.0.1:8080/internal-article',
        contentText: 'Fallback RSS content text from feed.',
      },
      { fetch: fetchMock },
    )

    expect(fetchMock).not.toHaveBeenCalled()
    expect(result).toBe('Fallback RSS content text from feed.')
  })

  it('falls back to contentText when redirect targets a private address', async () => {
    const fetchMock: FetchLike = vi.fn(async () => {
      const res = new Response('<html><body><p>' + 'a'.repeat(300) + '</p></body></html>', {
        status: 200,
      })
      Object.defineProperty(res, 'url', {
        value: 'http://169.254.169.254/latest/meta-data/',
      })
      return res
    })

    const result = await scrapeArticleText(
      {
        url: 'https://news.example.com/redirect',
        contentText: 'Safe fallback contentText.',
      },
      { fetch: fetchMock },
    )

    expect(result).toBe('Safe fallback contentText.')
  })

  it('falls back to contentText when fetch fails or scraped text is under 200 chars', async () => {
    const failingFetch: FetchLike = vi.fn(async () => {
      throw new Error('Network error')
    })

    const fromError = await scrapeArticleText(
      {
        url: 'https://news.example.com/error',
        contentText: 'Fallback after network error.',
      },
      { fetch: failingFetch },
    )
    expect(fromError).toBe('Fallback after network error.')

    const shortHtmlFetch: FetchLike = vi.fn(async () => {
      return new Response(
        '<html><body><article><p>Artikel ini terlalu singkat untuk diproses.</p></article></body></html>',
        { status: 200 },
      )
    })

    const fromShort = await scrapeArticleText(
      {
        url: 'https://news.example.com/short',
        contentText: 'Fallback after short scrape.',
      },
      { fetch: shortHtmlFetch },
    )
    expect(fromShort).toBe('Fallback after short scrape.')
  })
})
