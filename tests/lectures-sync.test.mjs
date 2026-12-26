import test from 'node:test'
import assert from 'node:assert/strict'
import { createYouTubeClient, makeCatalog, durationSeconds } from '../scripts/sync-lectures.mjs'
import { readIslamHouseLectures } from '../scripts/islamhouse-lectures.mjs'

const channelId = `UC${'a'.repeat(22)}`
const ids = ['11111111111', '22222222222', '33333333333', '44444444444']
const date = '2025-01-01T00:00:00Z'
const row = (id, position) => ({ contentDetails: { videoId: id }, snippet: { position } })
const metadata = (id, embeddable = true, regionRestriction) => ({
  id,
  snippet: { channelId, title: id, description: '', publishedAt: date, liveBroadcastContent: 'none' },
  status: { privacyStatus: 'public', embeddable },
  contentDetails: { duration: 'PT9M30S', regionRestriction },
})

test('reads official pagination, deduplicates, retains series order and excludes unavailable media', async () => {
  const calls = []
  const api = {
    async get(resource, params) {
      calls.push([resource, params])
      if (resource === 'search') return { items: [{ id: { videoId: ids[0] } }] }
      if (resource === 'channels')
        return {
          items: [
            {
              id: channelId,
              snippet: { title: 'Source' },
              contentDetails: { relatedPlaylists: { uploads: 'uploads' } },
            },
          ],
        }
      if (resource === 'playlists')
        return {
          items: [
            {
              id: 'series',
              snippet: { channelId, title: 'Series', description: '' },
              contentDetails: { itemCount: 3 },
            },
          ],
        }
      if (resource === 'playlistItems' && params.playlistId === 'series')
        return { items: [row(ids[1], 0), row(ids[2], 1), row(ids[0], 2)] }
      if (resource === 'playlistItems' && !params.pageToken)
        return { items: [row(ids[0], 0)], nextPageToken: 'next' }
      if (resource === 'playlistItems') return { items: [row(ids[0], 1), row(ids[3], 2)] }
      return {
        items: [
          { ...metadata(ids[0]), snippet: { ...metadata(ids[0]).snippet, title: 'فقه الصلاة' } },
          metadata(ids[1]),
          metadata(ids[2], false),
          metadata(ids[3], true, { blocked: ['SA'] }),
        ],
      }
    },
  }
  const result = await makeCatalog(
    api,
    [
      {
        id: channelId,
        playlists: [{ title: 'Series', speaker: { id: 'speaker', name: 'Speaker' }, categories: ['hadith'] }],
      },
    ],
    date,
    { fiqh: ['فقه'] },
  )
  assert.ok(calls.some(([resource, params]) => resource === 'search' && params.channelId === channelId))
  assert.ok(result.index.find(item => item.id.endsWith(ids[0])).categories.includes('fiqh'))
  assert.equal(result.index.length, 3)
  assert.equal(result.index.filter((item) => item.availability === 'available').length, 2)
  assert.equal(result.index.find((item) => item.id.endsWith(ids[3])).speaker, null)
  assert.deepEqual(
    result.series[0].episodes.map((item) => item.item?.id ?? null),
    [`youtube-${ids[1]}`, null, `youtube-${ids[0]}`],
  )
  assert.ok(calls.some(([, params]) => params.pageToken === 'next'))
  assert.equal(calls.filter(([resource]) => resource === 'videos').length, 1)
  assert.equal(durationSeconds('PT1H2M3S'), 3723)
  assert.equal(durationSeconds('PT0S'), null)
})

test('does not retry forbidden requests and bounds rate-limit retries', async () => {
  let calls = 0
  const forbidden = createYouTubeClient('test-secret', async () => {
    calls += 1
    return new Response(null, { status: 403 })
  })
  await assert.rejects(forbidden.get('channels', { id: channelId }), /^Error: YouTube channels: HTTP 403$/)
  assert.equal(calls, 1)
  const limited = createYouTubeClient(
    'test-secret',
    async () => new Response(null, { status: 429, headers: { 'retry-after': '0' } }),
  )
  await assert.rejects(limited.get('channels', { id: channelId }), /HTTP 429/)
  assert.equal(limited.calls, 2)
})

test('uses only verified MP3 ranges and keeps unavailable audio episodes in series order', async () => {
  const item = {
    id: 123,
    title: 'السلسلة الصوتية',
    type: 'audios',
    source_language: 'ar',
    add_date: 1735689600,
    prepared_by: [{ id: 456, kind: 'author', title: 'مؤلف السلسلة' }],
    attachments: [
      {
        order: 2,
        extension_type: 'MP3',
        description: 'الدرس الثالث',
        url: 'https://d1.islamhouse.com/test-3.mp3',
      },
      { order: 1, extension_type: 'PDF', url: 'https://d1.islamhouse.com/test.pdf' },
      {
        order: 0,
        extension_type: 'MP3',
        duration: '7:30',
        description: 'الدرس الأول',
        url: 'https://d1.islamhouse.com/test-1.mp3',
      },
      { order: 3, extension_type: 'MP3', description: 'مرفق خارجي', url: 'https://example.test/test.mp3' },
    ],
  }
  const visited = []
  const result = await readIslamHouseLectures(
    [{ id: 123, categories: ['fiqh'] }],
    date,
    async (url, options) => {
      visited.push(url)
      if (url.includes('/get-item/123/')) return Response.json(item)
      assert.equal(options.headers.Range, 'bytes=0-0')
      if (url.includes('test-3')) return new Response(null, { status: 404 })
      return new Response(null, {
        status: 206,
        headers: { 'content-type': 'audio/mpeg', 'content-range': 'bytes 0-0/4321' },
      })
    },
  )
  assert.equal(visited.length, 3)
  assert.equal(result.items.length, 1)
  assert.equal(result.items[0].sourceUrl, 'https://islamhouse.com/ar/audios/123/')
  assert.equal(result.items[0].durationSeconds, 450)
  assert.equal(result.items[0].speaker, null)
  assert.deepEqual(result.items[0].authors, [{ id: 'islamhouse-author-456', name: 'مؤلف السلسلة' }])
  assert.deepEqual(
    result.series[0].episodes.map((entry) => [entry.id, !!entry.item]),
    [
      ['islamhouse-123-0', true],
      ['islamhouse-123-2', false],
      ['islamhouse-123-3', false],
    ],
  )
})
