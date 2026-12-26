import { afterEach, expect, it, vi } from 'vitest'
import { fetchCatalog, isVideoLecture } from '../src/features/lectures/data'
import { indexSchema, lectureSchema } from '../src/features/lectures/model'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('rejects expired or invalid snapshots and forwards the abort signal', async () => {
  const controller = new AbortController()
  const fetcher = vi.fn(
    async () =>
      new Response(JSON.stringify({ generatedAt: '2020-01-01T00:00:00Z', data: [] }), {
        headers: { 'content-type': 'application/json' },
      }),
  )
  vi.stubGlobal('fetch', fetcher)
  await expect(fetchCatalog('index', indexSchema, controller.signal)).rejects.toMatchObject({ status: 410 })
  expect(fetcher).toHaveBeenCalledWith('/lecture-data/index.json', { signal: controller.signal })
  fetcher.mockResolvedValueOnce(
    new Response(JSON.stringify({ generatedAt: new Date().toISOString(), data: {} }), {
      headers: { 'content-type': 'application/json' },
    }),
  )
  await expect(fetchCatalog('index', indexSchema)).rejects.toMatchObject({ status: 422 })
})

it('classifies access and rate-limit errors without treating SPA HTML as metadata', async () => {
  const fetcher = vi.fn()
  vi.stubGlobal('fetch', fetcher)
  fetcher.mockResolvedValueOnce(new Response(null, { status: 403 }))
  await expect(fetchCatalog('index', indexSchema)).rejects.toMatchObject({ status: 403 })
  fetcher.mockResolvedValueOnce(new Response(null, { status: 429, headers: { 'retry-after': '20' } }))
  await expect(fetchCatalog('index', indexSchema)).rejects.toMatchObject({
    status: 429,
    retryAt: expect.any(Number),
  })
  fetcher.mockResolvedValueOnce(new Response('<html></html>', { headers: { 'content-type': 'text/html' } }))
  await expect(fetchCatalog('index', indexSchema)).rejects.toMatchObject({ status: 404 })
})

it('refuses an arbitrary embedding origin', () => {
  expect(
    lectureSchema.safeParse({
      id: 'youtube-abcdefghijk',
      mediaType: 'video',
      title: 'درس',
      speaker: null,
      speakerId: null,
      sourceName: 'YouTube',
      thumbnail: null,
      description: '',
      durationSeconds: null,
      publishedAt: null,
      checkedAt: null,
      categories: [],
      seriesIds: [],
      availability: 'available',
      playbackReference: 'abcdefghijk',
      sourceUrl: 'https://example.test/watch?v=abcdefghijk',
    }).success,
  ).toBe(false)
})

it('admits YouTube video IDs and rejects old audio and malformed identifiers', () => {
  expect(isVideoLecture('youtube-abcdefghijk')).toBe(true)
  expect(isVideoLecture('islamhouse-12-34')).toBe(false)
  expect(isVideoLecture('youtube-abcdefghijk/')).toBe(false)
})
