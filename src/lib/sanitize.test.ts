import { describe, expect, it } from 'vitest'
import { extractExcerpt, extractPlainText, sanitizeArticleHtml } from './sanitize'

describe('sanitizeArticleHtml', () => {
  it('preserves safe prose markup and normalizes external links', () => {
    const html =
      '<p>Hello <strong>world</strong>! Read <a href="https://example.com/post">this</a>.</p>'
    const result = sanitizeArticleHtml(html)
    expect(result).toContain('<p>Hello <strong>world</strong>!')
    expect(result).toContain('href="https://example.com/post"')
    expect(result).toContain('rel="noopener noreferrer"')
    expect(result).toContain('target="_blank"')
  })

  it('strips script, iframe, style, form, and inline event handlers', () => {
    const dirty =
      '<p onclick="alert(1)">Text</p><script>alert("xss")</script><iframe src="https://evil.com"></iframe><style>body{display:none}</style><img src="https://example.com/a.png" onerror="fetch(1)" alt="pic">'
    const clean = sanitizeArticleHtml(dirty)
    expect(clean).not.toContain('<script')
    expect(clean).not.toContain('alert(')
    expect(clean).not.toContain('<iframe')
    expect(clean).not.toContain('<style')
    expect(clean).not.toContain('onclick')
    expect(clean).not.toContain('onerror')
    expect(clean).toContain('<p>Text</p>')
    expect(clean).toContain('<img src="https://example.com/a.png" alt="pic" />')
  })

  it('strips javascript: and data: URLs from links and images', () => {
    const dirty =
      '<a href="javascript:alert(1)">Click</a> <img src="data:text/html,<script>alert(1)</script>" alt="bad">'
    const clean = sanitizeArticleHtml(dirty)
    expect(clean).not.toContain('javascript:')
    expect(clean).not.toContain('data:')
    expect(clean).toContain('<a>Click</a>')
  })

  it('returns empty string for null, undefined, or whitespace', () => {
    expect(sanitizeArticleHtml(null)).toBe('')
    expect(sanitizeArticleHtml(undefined)).toBe('')
    expect(sanitizeArticleHtml('   ')).toBe('')
  })
})

describe('extractPlainText and extractExcerpt', () => {
  it('strips tags, decodes HTML entities, and collapses whitespace', () => {
    const html =
      '<p>First &amp; <em>second</em>   paragraph.</p>\n<p>Third &lt;tag&gt; &quot;quoted&quot;.</p>'
    expect(extractPlainText(html)).toBe(
      'First & second paragraph. Third <tag> "quoted".',
    )
  })

  it('truncates long text into a clean word-boundary excerpt with ellipsis', () => {
    const longText =
      '<p>One two three four five six seven eight nine ten eleven twelve.</p>'
    expect(extractExcerpt(longText, 25)).toBe('One two three four five…')
    expect(extractExcerpt('<p>Short text</p>', 100)).toBe('Short text')
  })
})
