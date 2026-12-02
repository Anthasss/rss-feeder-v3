import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import {
  FeedParseError,
  canonicalizeArticleUrl,
  deriveExternalId,
  parseFeedXml,
} from './feed-parser'

describe('canonicalizeArticleUrl', () => {
  it('strips tracking parameters while preserving functional parameters and canonicalizing URL parts', () => {
    expect(
      canonicalizeArticleUrl(
        '  HTTPS://News.EXAMPLE.COM/articles/42/?utm_source=newsletter&utm_medium=email&fbclid=fb123&gclid=g456&mc_cid=mc1&mc_eid=mc2&p=3&id=42&page=2#comments  ',
      ),
    ).toBe('https://news.example.com/articles/42?id=42&p=3&page=2')
  })
})

describe('deriveExternalId', () => {
  it('prefers guid or id over link and title+publishedAt hash', () => {
    expect(
      deriveExternalId({
        guid: '  urn:uuid:abc-123  ',
        link: 'https://example.com/posts/1',
        title: 'Post 1',
        publishedAt: new Date('2026-01-01T00:00:00Z'),
      }),
    ).toBe('urn:uuid:abc-123')

    expect(
      deriveExternalId({
        id: 'tag:example.com,2026:post-2',
        link: 'https://example.com/posts/2',
        title: 'Post 2',
      }),
    ).toBe('tag:example.com,2026:post-2')
  })

  it('falls back to canonicalized link when guid/id are missing', () => {
    expect(
      deriveExternalId({
        link: 'HTTPS://EXAMPLE.COM/posts/1/?b=2&a=1#section',
        title: 'Post 1',
      }),
    ).toBe('https://example.com/posts/1?a=1&b=2')
  })

  it('falls back to deterministic SHA-256 of title + publishedAt when guid/id and link are missing', () => {
    const publishedAt = new Date('2026-03-15T12:00:00.000Z')
    const expected = createHash('sha256')
      .update('Untitled Post|2026-03-15T12:00:00.000Z')
      .digest('hex')

    expect(
      deriveExternalId({
        title: 'Untitled Post',
        publishedAt,
      }),
    ).toBe(expected)
  })
})

describe('parseFeedXml', () => {
  it('parses RSS 2.0 feeds into normalized Feed metadata and Articles with XSS stripped', () => {
    const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>Example Engineering</title>
    <link>https://example.com</link>
    <description>Notes on distributed systems</description>
    <item>
      <guid isPermaLink="false">post-101</guid>
      <title>First Post</title>
      <link>https://example.com/posts/101</link>
      <dc:creator>Ada Lovelace</dc:creator>
      <pubDate>Mon, 02 Feb 2026 10:00:00 GMT</pubDate>
      <description>Short summary</description>
      <content:encoded><![CDATA[<p>Body with <script>alert(1)</script><strong>bold</strong> text.</p>]]></content:encoded>
    </item>
    <item>
      <title>Second Post Without Guid</title>
      <link>https://example.com/posts/102/#top</link>
      <author>Grace Hopper</author>
      <pubDate>Tue, 03 Feb 2026 11:30:00 GMT</pubDate>
      <description><![CDATA[<p onclick="evil()">Plain description</p>]]></description>
    </item>
  </channel>
</rss>`

    const feed = parseFeedXml(rssXml)
    expect(feed.title).toBe('Example Engineering')
    expect(feed.description).toBe('Notes on distributed systems')
    expect(feed.siteUrl).toBe('https://example.com/')
    expect(feed.articles).toHaveLength(2)

    const [first, second] = feed.articles
    expect(first.externalId).toBe('post-101')
    expect(first.title).toBe('First Post')
    expect(first.url).toBe('https://example.com/posts/101')
    expect(first.author).toBe('Ada Lovelace')
    expect(first.publishedAt?.toISOString()).toBe('2026-02-02T10:00:00.000Z')
    expect(first.contentHtml).toBe('<p>Body with <strong>bold</strong> text.</p>')
    expect(first.contentText).toBe('Body with bold text.')
    expect(first.excerpt).toBe('Body with bold text.')

    expect(second.externalId).toBe('https://example.com/posts/102')
    expect(second.author).toBe('Grace Hopper')
    expect(second.contentHtml).toBe('<p>Plain description</p>')
  })

  it('parses Atom feeds into normalized Feed metadata and Articles', () => {
    const atomXml = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>Atom Updates</title>
  <subtitle>Release announcements</subtitle>
  <link href="https://atom.example.org/feed.xml" rel="self" />
  <link href="https://atom.example.org/" rel="alternate" />
  <entry>
    <id>tag:atom.example.org,2026:1</id>
    <title>Release v1.0</title>
    <link href="https://atom.example.org/releases/1" rel="alternate" />
    <author>
      <name>Linus</name>
    </author>
    <published>2026-04-01T08:00:00Z</published>
    <content type="html">&lt;p&gt;Shipped &lt;em&gt;v1.0&lt;/em&gt;&lt;/p&gt;&lt;script&gt;xss()&lt;/script&gt;</content>
  </entry>
</feed>`

    const feed = parseFeedXml(atomXml)
    expect(feed.title).toBe('Atom Updates')
    expect(feed.description).toBe('Release announcements')
    expect(feed.siteUrl).toBe('https://atom.example.org/')
    expect(feed.articles).toHaveLength(1)

    const [entry] = feed.articles
    expect(entry.externalId).toBe('tag:atom.example.org,2026:1')
    expect(entry.title).toBe('Release v1.0')
    expect(entry.url).toBe('https://atom.example.org/releases/1')
    expect(entry.author).toBe('Linus')
    expect(entry.publishedAt?.toISOString()).toBe('2026-04-01T08:00:00.000Z')
    expect(entry.contentHtml).toBe('<p>Shipped <em>v1.0</em></p>')
    expect(entry.contentText).toBe('Shipped v1.0')
  })

  it('canonicalizes article.url in RSS and Atom feeds and sets null when link is absent', () => {
    const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>News Feed</title>
    <link>https://news.example.com</link>
    <item>
      <guid>story-1</guid>
      <title>Tracked Story</title>
      <link>HTTPS://News.Example.com/2026/story-1/?utm_source=rss&amp;fbclid=fb1&amp;gclid=g1&amp;mc_cid=c1&amp;mc_eid=e1&amp;page=2&amp;id=99#top</link>
    </item>
    <item>
      <guid>story-2</guid>
      <title>Linkless Story</title>
    </item>
  </channel>
</rss>`

    const rssFeed = parseFeedXml(rssXml)
    expect(rssFeed.articles[0].url).toBe(
      'https://news.example.com/2026/story-1?id=99&page=2',
    )
    expect(rssFeed.articles[1].url).toBeNull()

    const atomXml = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>Atom News</title>
  <entry>
    <id>atom-1</id>
    <title>Tracked Atom Entry</title>
    <link href="https://atom.example.org/posts/7/?utm_campaign=daily&amp;p=7#section" rel="alternate" />
  </entry>
</feed>`

    const atomFeed = parseFeedXml(atomXml)
    expect(atomFeed.articles[0].url).toBe('https://atom.example.org/posts/7?p=7')
  })

  it('throws FeedParseError for malformed XML or non-feed documents', () => {
    expect(() => parseFeedXml('')).toThrow(FeedParseError)
    expect(() => parseFeedXml('<rss><channel><unclosed></rss>')).toThrow(
      FeedParseError,
    )
    expect(() =>
      parseFeedXml('<html><body><h1>Not a feed</h1></body></html>'),
    ).toThrow(FeedParseError)
  })
})
