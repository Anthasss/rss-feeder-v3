import { describe, expect, it } from 'vitest'
import { resolvePublicationTitle } from '@/lib/publication-title'

describe('resolvePublicationTitle', () => {
  const publication = {
    title: 'Original title',
    titleIndonesian: 'Judul Indonesia',
    titleEnglish: 'English title',
  }

  it('prefers the configured language title', () => {
    expect(resolvePublicationTitle(publication, 'indonesian')).toBe(
      'Judul Indonesia',
    )
    expect(resolvePublicationTitle(publication, 'english')).toBe('English title')
    expect(resolvePublicationTitle(publication, 'original')).toBe(
      'Original title',
    )
  })

  it('falls back to the original title when the translation is missing', () => {
    expect(
      resolvePublicationTitle(
        { ...publication, titleIndonesian: null },
        'indonesian',
      ),
    ).toBe('Original title')
    expect(
      resolvePublicationTitle({ ...publication, titleEnglish: null }, 'english'),
    ).toBe('Original title')
    expect(
      resolvePublicationTitle({ ...publication, titleEnglish: '' }, 'english'),
    ).toBe('Original title')
    expect(
      resolvePublicationTitle(
        { ...publication, titleIndonesian: '' },
        'indonesian',
      ),
    ).toBe('Original title')
  })
})
