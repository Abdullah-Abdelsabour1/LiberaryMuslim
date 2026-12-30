import { afterEach, expect, it, vi } from 'vitest'
import { handleYoutube } from '../server/youtubeService'

afterEach(() => vi.unstubAllGlobals())
const call = (query: string, key = 'private-test-key') =>
  handleYoutube(new Request('http://localhost/api/youtube?' + query), { YOUTUBE_DATA_API_KEY: key })

it('queries YouTube with the page token and verifies returned IDs before exposing playable videos', async () => {
  const id = 'testvideo01'
  const unavailable = 'testvideo02'
  const fetcher = vi.fn(async (url: string) =>
    new URL(url).pathname.endsWith('/search')
      ? Response.json({
          items: [{ id: { videoId: id } }, { id: { videoId: unavailable } }],
          nextPageToken: 'next',
        })
      : Response.json({
          items: [
            {
              id,
              snippet: {
                title: 'درس',
                description: '',
                channelTitle: 'قناة',
                liveBroadcastContent: 'none',
                thumbnails: { medium: { url: 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg' } },
              },
              contentDetails: { duration: 'PT9M30S' },
              status: { privacyStatus: 'public', embeddable: true },
            },
            {
              id: unavailable,
              snippet: {},
              contentDetails: {},
              status: { privacyStatus: 'private', embeddable: false },
            },
          ],
        }),
  )
  vi.stubGlobal('fetch', fetcher)
  const response = await call('q=fiqh&pageToken=previous')
  const page = await response.json()
  expect(page.items).toMatchObject([{ id, durationSeconds: 570 }])
  expect(page.items).toHaveLength(1)
  expect(page.nextPageToken).toBe('next')
  const url = new URL(fetcher.mock.calls[0][0])
  expect(Object.fromEntries(url.searchParams)).toMatchObject({
    q: 'fiqh',
    type: 'video',
    order: 'relevance',
    maxResults: '12',
    pageToken: 'previous',
  })
  expect(url.searchParams.has('key')).toBe(false)
  expect(response.headers.get('Cache-Control')).toBe('no-store')
  await call('q=fiqh&pageToken=previous')
  expect(fetcher).toHaveBeenCalledTimes(2)
})

it('reads a selected playlist through playlistItems.list', async () => {
  const fetcher = vi.fn(async () => Response.json({ items: [], nextPageToken: 'playlistNext' }))
  vi.stubGlobal('fetch', fetcher)
  const response = await call('playlist=PLplaylist01&pageToken=playlistPage')
  expect(await response.json()).toEqual({ items: [], nextPageToken: 'playlistNext' })
  expect(fetcher).toHaveBeenCalledWith(expect.stringContaining('/playlistItems?'), expect.anything())
})

it('sends category terms and scoped searches to YouTube using the existing page token', async () => {
  const fetcher = vi.fn(async (url: string) => {
    expect(new URL(url).pathname).toMatch(/\/search$/)
    return Response.json({ items: [] })
  })
  vi.stubGlobal('fetch', fetcher)
  const categoryOnly = await call('category=prophets&pageToken=topicNext')
  expect(categoryOnly.status).toBe(200)
  const params = new URL(fetcher.mock.calls[0][0]).searchParams
  expect(params.get('q')).toContain('قصص الأنبياء')
  expect(params.get('pageToken')).toBe('topicNext')
  await call(new URLSearchParams({ category: 'prophets', q: 'موسى' }).toString())
  expect(new URL(fetcher.mock.calls[1][0]).searchParams.get('q')).toBe('موسى قصص الأنبياء')
  expect((await call('category=constructor')).status).toBe(400)
  expect(fetcher).toHaveBeenCalledTimes(2)
})

it('distinguishes quota, invalid key, missing key, network failure and unavailable video', async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ error: { errors: [{ reason: 'quotaExceeded' }] } }, { status: 403 }),
    )
    .mockResolvedValueOnce(
      Response.json({ error: { details: [{ reason: 'API_KEY_INVALID' }] } }, { status: 400 }),
    )
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(Response.json({ items: [] }))
  vi.stubGlobal('fetch', fetcher)
  const url = 'mode=video&id=notfound001'
  for (const [status, error] of [
    [503, 'missingKey'],
    [429, 'quotaExceeded'],
    [503, 'invalidKey'],
    [503, 'network'],
    [404, 'unavailable'],
  ] as const) {
    const response = await call(url, error === 'missingKey' ? '' : undefined)
    expect(response.status).toBe(status)
    expect(await response.json()).toEqual(
      error === 'missingKey' ? { error, variable: 'YOUTUBE_DATA_API_KEY' } : { error },
    )
  }
})
