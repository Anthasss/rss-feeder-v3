import { isIP } from 'node:net'

export class FeedUrlError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'FeedUrlError'
  }
}

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
])

function isBlockedIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number)
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true
  }
  const [a, b] = parts

  // 0.0.0.0/8 ("this" network) & 127.0.0.0/8 (loopback)
  if (a === 0 || a === 127) return true
  // 10.0.0.0/8 (RFC1918 private)
  if (a === 10) return true
  // 100.64.0.0/10 (CGNAT)
  if (a === 100 && b >= 64 && b <= 127) return true
  // 169.254.0.0/16 (link-local / cloud metadata)
  if (a === 169 && b === 254) return true
  // 172.16.0.0/12 (RFC1918 private)
  if (a === 172 && b >= 16 && b <= 31) return true
  // 192.168.0.0/16 (RFC1918 private)
  if (a === 192 && b === 168) return true
  // 224.0.0.0/4 (multicast) & 240.0.0.0/4 (reserved/broadcast)
  if (a >= 224) return true

  return false
}

function isBlockedIpv6(rawIp: string): boolean {
  const ip = rawIp.toLowerCase().split('%')[0]

  if (ip === '::' || ip === '::1') return true

  // IPv4-mapped IPv6 in dotted form (::ffff:127.0.0.1)
  if (ip.startsWith('::ffff:')) {
    const tail = ip.slice('::ffff:'.length)
    if (isIP(tail) === 4) {
      return isBlockedIpv4(tail)
    }
    // WHATWG URL normalizes ::ffff:127.0.0.1 to ::ffff:7f00:1
    const hexGroups = tail.split(':')
    if (hexGroups.length === 2) {
      const hi = Number.parseInt(hexGroups[0], 16)
      const lo = Number.parseInt(hexGroups[1], 16)
      if (!Number.isNaN(hi) && !Number.isNaN(lo)) {
        const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`
        return isBlockedIpv4(ipv4)
      }
    }
  }

  // Unique local addresses (fc00::/7 -> fc00..fdff)
  if (ip.startsWith('fc') || ip.startsWith('fd')) return true
  // Link-local (fe80::/10 -> fe80..febf)
  if (/^fe[89ab]/.test(ip)) return true
  // Multicast (ff00::/8)
  if (ip.startsWith('ff')) return true

  return false
}

function isBlockedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/\.+$/, '')
  if (BLOCKED_HOSTNAMES.has(lower)) return true
  if (
    lower.endsWith('.localhost') ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true
  }
  return false
}

/**
 * Validates that a feed URL uses HTTP(S) and does not target loopback,
 * link-local, or private network addresses.
 */
export function assertSafeFeedUrl(rawUrl: string): URL {
  let parsed: URL
  try {
    parsed = new URL(rawUrl.trim())
  } catch {
    throw new FeedUrlError('Invalid feed URL')
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new FeedUrlError(
      `Unsupported URL scheme "${parsed.protocol}"; only http: and https: are allowed`,
    )
  }

  if (!parsed.hostname) {
    throw new FeedUrlError('Feed URL must include a hostname')
  }

  const unbracketed =
    parsed.hostname.startsWith('[') && parsed.hostname.endsWith(']')
      ? parsed.hostname.slice(1, -1)
      : parsed.hostname

  if (isBlockedHostname(unbracketed)) {
    throw new FeedUrlError(
      `Blocked host "${unbracketed}": private or local addresses are not allowed`,
    )
  }

  const ipVersion = isIP(unbracketed)
  if (ipVersion === 4 && isBlockedIpv4(unbracketed)) {
    throw new FeedUrlError(
      `Blocked IPv4 address "${unbracketed}": private, loopback, or link-local addresses are not allowed`,
    )
  }
  if (ipVersion === 6 && isBlockedIpv6(unbracketed)) {
    throw new FeedUrlError(
      `Blocked IPv6 address "${unbracketed}": private, loopback, or link-local addresses are not allowed`,
    )
  }

  return parsed
}
