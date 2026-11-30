import sanitizeHtml from 'sanitize-html'

const ALLOWED_TAGS = [
  'a',
  'b',
  'blockquote',
  'br',
  'code',
  'del',
  'div',
  'em',
  'figcaption',
  'figure',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'hr',
  'i',
  'img',
  'li',
  'ol',
  'p',
  'pre',
  's',
  'span',
  'strong',
  'sub',
  'sup',
  'table',
  'tbody',
  'td',
  'th',
  'thead',
  'tr',
  'ul',
]

const SANITIZE_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: ALLOWED_TAGS,
  allowedAttributes: {
    a: ['href', 'title', 'target', 'rel'],
    img: ['src', 'alt', 'title', 'width', 'height'],
  },
  allowedSchemes: ['http', 'https', 'mailto'],
  allowedSchemesByTag: {
    img: ['http', 'https'],
  },
  disallowedTagsMode: 'discard',
  transformTags: {
    a: (tagName, attribs) => {
      const href = attribs.href?.trim() ?? ''
      const isSafeExternal = /^(?:https?:|mailto:)/i.test(href)
      if (!isSafeExternal) {
        const { target: _t, rel: _r, ...rest } = attribs
        return { tagName, attribs: rest }
      }
      return {
        tagName,
        attribs: {
          ...attribs,
          target: '_blank',
          rel: 'noopener noreferrer',
        },
      }
    },
  },
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = Number.parseInt(hex, 16)
      return Number.isNaN(code) ? '' : String.fromCodePoint(code)
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number.parseInt(dec, 10)
      return Number.isNaN(code) ? '' : String.fromCodePoint(code)
    })
}

/**
 * Sanitizes article HTML server-side, stripping scripts, iframes, styles,
 * inline event handlers, and unsafe URL schemes.
 */
export function sanitizeArticleHtml(html: string | null | undefined): string {
  if (!html || !html.trim()) return ''
  return sanitizeHtml(html, SANITIZE_OPTIONS).trim()
}

/**
 * Extracts normalized plain text from HTML for full-text search and excerpts.
 */
export function extractPlainText(html: string | null | undefined): string {
  if (!html || !html.trim()) return ''

  // Pad block-level boundaries so adjacent blocks don't concatenate words.
  const spaced = html.replace(
    /<\/?(?:p|div|li|br|h[1-6]|blockquote|tr|pre|hr)\b[^>]*>/gi,
    ' ',
  )

  const stripped = sanitizeHtml(spaced, {
    allowedTags: [],
    allowedAttributes: {},
    disallowedTagsMode: 'discard',
  })

  return decodeHtmlEntities(stripped).replace(/\s+/g, ' ').trim()
}

/**
 * Extracts a clean word-boundary plain-text excerpt from HTML or text.
 */
export function extractExcerpt(
  htmlOrText: string | null | undefined,
  maxLength = 240,
): string {
  const plain = extractPlainText(htmlOrText)
  if (!plain || plain.length <= maxLength) return plain

  const slice = plain.slice(0, maxLength).trimEnd()
  const lastSpace = slice.lastIndexOf(' ')
  const cut = lastSpace > Math.floor(maxLength * 0.4) ? slice.slice(0, lastSpace) : slice
  return `${cut.replace(/[.,;:!?-]+$/, '')}…`
}
