const maxEntries = 300
const ttl = 3 * 60_000
const cache = new Map<string, { expires: number; data: unknown }>()
const pending = new Map<string, Promise<unknown>>()

export class YoutubeError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
  ) {
    super(code)
  }
}

export async function youtube<T>(
  resource: 'search' | 'playlistItems' | 'playlists' | 'videos',
  params: Record<string, string>,
  apiKey: string,
): Promise<T> {
  const query = new URLSearchParams(params)
  query.sort()
  const cacheKey = resource + '?' + query
  const cached = cache.get(cacheKey)
  if (cached && cached.expires > Date.now()) return cached.data as T
  cache.delete(cacheKey)

  const active = pending.get(cacheKey)
  if (active) return active as Promise<T>

  const request = (async () => {
    let response: Response
    try {
      response = await fetch('https://www.googleapis.com/youtube/v3/' + resource + '?' + query, {
        headers: { 'X-Goog-Api-Key': apiKey },
        signal: AbortSignal.timeout(10_000),
        redirect: 'error',
      })
    } catch {
      throw new YoutubeError('network', 503)
    }
    const data = await response.json().catch(() => null)
    if (!response.ok) {
      const reasons = [
        ...(data?.error?.errors ?? []).map((entry: { reason: string }) => entry.reason),
        ...(data?.error?.details ?? []).map((entry: { reason: string }) => entry.reason),
      ]
      if (response.status === 429 || reasons.some((reason) => /quota|limitExceeded/i.test(reason)))
        throw new YoutubeError('quotaExceeded', 429)
      if (reasons.some((reason) => /keyInvalid|API_KEY|accessNotConfigured|SERVICE_DISABLED/i.test(reason)))
        throw new YoutubeError('invalidKey', 503)
      if (response.status === 404) throw new YoutubeError('unavailable', 404)
      if (reasons.includes('invalidPageToken')) throw new YoutubeError('invalidRequest', 400)
      throw new YoutubeError('upstream', 502)
    }
    if (!Array.isArray(data?.items)) throw new YoutubeError('upstream', 502)
    if (cache.size >= maxEntries) {
      const oldest = cache.keys().next().value
      if (oldest) cache.delete(oldest)
    }
    cache.set(cacheKey, { expires: Date.now() + ttl, data })
    return data
  })()
  pending.set(cacheKey, request)
  try {
    return await request
  } finally {
    pending.delete(cacheKey)
  }
}
