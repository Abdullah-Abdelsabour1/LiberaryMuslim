import { cp, lstat, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'
import {
  lectureSchema,
  seriesSchema,
  summarySchema,
  videoId,
  youtubeUrl,
} from '../src/features/lectures/model.ts'
import { categoryTerms } from './lecture-categories.mjs'
import { sources } from './lecture-sources.mjs'

const list = z.object({ items: z.array(z.unknown()), nextPageToken: z.string().optional() })
const channel = z.object({
  id: z.string().regex(/^UC[\w-]{22}$/),
  snippet: z.object({ title: z.string() }),
  contentDetails: z.object({ relatedPlaylists: z.object({ uploads: z.string() }) }),
})
const playlist = z.object({
  id: z.string(),
  snippet: z.object({ channelId: z.string(), title: z.string(), description: z.string() }),
  contentDetails: z.object({ itemCount: z.number().int().nonnegative() }),
})
const playlistItem = z.object({
  snippet: z.object({ position: z.number().int().nonnegative() }),
  contentDetails: z.object({ videoId: z.string().regex(videoId) }),
})
const video = z.object({
  id: z.string().regex(videoId),
  snippet: z.object({
    channelId: z.string(),
    title: z.string(),
    description: z.string(),
    publishedAt: z.iso.datetime({ offset: true }),
    defaultAudioLanguage: z.string().optional(),
    liveBroadcastContent: z.enum(['none', 'live', 'upcoming']),
    thumbnails: z.record(z.string(), z.object({ url: z.string() })).default({}),
  }),
  contentDetails: z.object({
    duration: z.string(),
    regionRestriction: z
      .object({ allowed: z.array(z.string()).optional(), blocked: z.array(z.string()).optional() })
      .optional(),
    contentRating: z.object({ ytRating: z.string().optional() }).optional(),
  }),
  status: z.object({ privacyStatus: z.string(), embeddable: z.boolean() }),
})

export function durationSeconds(iso) {
  const found = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(iso)
  if (!found) return null
  const [days, hours, minutes, seconds] = found.slice(1).map((value) => Number(value ?? 0))
  return days * 86400 + hours * 3600 + minutes * 60 + seconds || null
}

export function createYouTubeClient(key, fetcher = fetch) {
  let calls = 0
  return {
    get calls() {
      return calls
    },
    async get(resource, parameters) {
      for (let attempt = 0; attempt < 2; attempt += 1) {
        const url = new URL(`https://www.googleapis.com/youtube/v3/${resource}`)
        url.search = new URLSearchParams({ ...parameters, key }).toString()
        calls += 1
        let response
        try {
          response = await fetcher(url, { signal: AbortSignal.timeout(15000), redirect: 'error' })
        } catch {
          throw new Error(`YouTube ${resource}: network failure`)
        }
        if (response.ok) return list.parse(await response.json())
        const header = response.headers.get('retry-after')
        const delay = header
          ? /^\d+$/.test(header)
            ? Number(header) * 1000
            : Date.parse(header) - Date.now()
          : 1000
        if (
          attempt === 0 &&
          (response.status === 429 || response.status >= 500) &&
          Number.isFinite(delay) &&
          delay <= 5000
        ) {
          await new Promise((done) => setTimeout(done, Math.max(0, delay)))
          continue
        }
        const failure = await response.json().catch(() => null)
        if (
          failure?.error?.errors?.some(({ reason }) =>
            ['quotaExceeded', 'dailyLimitExceeded'].includes(reason),
          )
        )
          throw new Error('YouTube quota exhausted. Previous catalog retained.')
        throw new Error(
          `YouTube ${resource}: HTTP ${response.status}${header ? ` (Retry-After: ${header})` : ''}`,
        )
      }
    },
  }
}

async function playlistEntries(api, id, maxPages) {
  const items = []
  const seen = new Set()
  let token
  for (let page = 0; page < maxPages; page += 1) {
    const result = await api.get('playlistItems', {
      part: 'snippet,contentDetails',
      playlistId: id,
      maxResults: '50',
      ...(token ? { pageToken: token } : {}),
    })
    items.push(...result.items.map((entry) => playlistItem.parse(entry)))
    token = result.nextPageToken
    if (!token) break
    if (seen.has(token)) throw new Error('YouTube repeated a playlist page token')
    seen.add(token)
  }
  return items
    .sort((a, b) => a.snippet.position - b.snippet.position)
    .map((entry) => entry.contentDetails.videoId)
}

async function videosById(api, ids) {
  const items = new Map()
  for (let offset = 0; offset < ids.length; offset += 50) {
    const page = await api.get('videos', {
      part: 'snippet,contentDetails,status',
      id: ids.slice(offset, offset + 50).join(','),
    })
    for (const input of page.items) {
      const item = video.parse(input)
      items.set(item.id, item)
    }
  }
  return items
}

function classify(item) {
  if (!item) return 'غير معاد من API (قد يكون خاصًا أو محذوفًا)'
  if (item.status.privacyStatus !== 'public') return 'غير عام'
  if (!item.status.embeddable) return 'ممنوع التضمين'
  if (item.snippet.liveBroadcastContent !== 'none') return 'بث غير مسجل'
  if (item.contentDetails.contentRating?.ytRating === 'ytAgeRestricted') return 'قيود العمر'
  if (item.contentDetails.regionRestriction) return 'قيود جغرافية'
  return 'عام وقابل للتضمين وفق البيانات'
}

export async function makeCatalog(api, definitions, generatedAt = new Date().toISOString(), discovery = {}) {
  const channels = new Map()
  const configuredPlaylists = new Map()
  const entries = new Set()
  const orderedSeries = []
  for (const source of definitions) {
    const reply = await api.get('channels', {
      part: 'snippet,contentDetails',
      ...(source.id ? { id: source.id } : { forHandle: source.handle }),
    })
    if (reply.items.length !== 1) throw new Error('An approved YouTube channel could not be resolved')
    const verified = channel.parse(reply.items[0])
    if (source.id && verified.id !== source.id) throw new Error('YouTube channel mismatch')
    channels.set(verified.id, verified.snippet.title)
    for (const id of await playlistEntries(api, verified.contentDetails.relatedPlaylists.uploads, 8))
      entries.add(id)
    for (const selection of source.playlists) {
      if (selection.id) configuredPlaylists.set(selection.id, { ...selection, channelId: verified.id })
    }
    const byTitle = new Map(
      source.playlists
        .filter((selection) => !selection.id)
        .map((selection) => [keyForTitle(selection.title), selection]),
    )
    let pageToken
    const seen = new Set()
    for (let page = 0; byTitle.size && page < 5; page += 1) {
      const reply = await api.get('playlists', {
        part: 'snippet,contentDetails',
        channelId: verified.id,
        maxResults: '50',
        ...(pageToken ? { pageToken } : {}),
      })
      for (const input of reply.items) {
        const item = playlist.parse(input)
        const title = keyForTitle(item.snippet.title)
        const config = byTitle.get(title)
        if (!config || item.snippet.channelId !== verified.id) continue
        byTitle.delete(title)
        const order = await playlistEntries(api, item.id, 20)
        orderedSeries.push({ item, config: { ...config, channelId: verified.id }, order })
        for (const id of order) entries.add(id)
      }
      pageToken = reply.nextPageToken
      if (!pageToken) break
      if (seen.has(pageToken)) throw new Error('YouTube repeated a channel playlist page token')
      seen.add(pageToken)
    }
  }
  const seriesDefinitions = [...configuredPlaylists.keys()]
  for (let offset = 0; offset < seriesDefinitions.length; offset += 50) {
    const ids = seriesDefinitions.slice(offset, offset + 50)
    const reply = await api.get('playlists', { part: 'snippet,contentDetails', id: ids.join(',') })
    for (const input of reply.items) {
      const item = playlist.parse(input)
      const config = configuredPlaylists.get(item.id)
      if (!config || item.snippet.channelId !== config.channelId) continue
      const order = await playlistEntries(api, item.id, 20)
      orderedSeries.push({ item, config, order })
      for (const id of order) entries.add(id)
    }
  }
  const videos = await videosById(api, [...entries])
  const discovered = new Map()
  const normalize = (value) => keyForTitle(value).replace(/[أإآ]/g, 'ا')
  for (const [category, terms] of Object.entries(discovery)) {
    const matches = new Set()
    function consider(item) {
      if (
        !item ||
        !channels.has(item.snippet.channelId) ||
        !item.status.embeddable ||
        item.status.privacyStatus !== 'public' ||
        item.snippet.liveBroadcastContent !== 'none' ||
        item.contentDetails.contentRating?.ytRating === 'ytAgeRestricted' ||
        item.contentDetails.regionRestriction?.allowed?.length === 0
      )
        return
      if (!/[\u0621-\u064a]/.test(item.snippet.title) || (item.snippet.defaultAudioLanguage && !/^ar(?:-|$)/i.test(item.snippet.defaultAudioLanguage))) return
      const curated = orderedSeries.some(
        ({ config, order }) =>
          config.channelId === item.snippet.channelId &&
          config.categories?.includes(category) &&
          order.includes(item.id),
      )
      if (!curated && !terms.some((term) => normalize(item.snippet.title).includes(normalize(term)))) return
      matches.add(item.id)
      const labels = discovered.get(item.id) ?? new Set()
      labels.add(category)
      discovered.set(item.id, labels)
    }
    for (const item of videos.values()) consider(item)
    for (const channelId of channels.keys()) {
      let token
      for (let page = 0; matches.size < 50 && page < 2; page++) {
        const response = await api.get('search', {
          part: 'snippet',
          type: 'video',
          channelId,
          q: terms.join('|'),
          relevanceLanguage: 'ar',
          videoEmbeddable: 'true',
          safeSearch: 'strict',
          maxResults: '50',
          ...(token ? { pageToken: token } : {}),
        })
        const ids = response.items
          .map((entry) => entry.id?.videoId)
          .filter((id) => typeof id === 'string' && videoId.test(id))
        for (const [id, item] of await videosById(
          api,
          ids.filter((id) => !videos.has(id)),
        )) {
          if (item.snippet.channelId === channelId) videos.set(id, item)
        }
        for (const id of ids) consider(videos.get(id))
        if (!response.nextPageToken || token === response.nextPageToken) break
        token = response.nextPageToken
      }
    }
  }
  const playable = new Map()
  for (const item of videos.values()) {
    if (!entries.has(item.id) && !discovered.has(item.id)) continue
    const kind = classify(item)
    if (
      !channels.has(item.snippet.channelId) ||
      !['عام وقابل للتضمين وفق البيانات', 'قيود جغرافية'].includes(kind)
    )
      continue
    if (item.contentDetails.regionRestriction?.allowed?.length === 0) continue
    const memberships = orderedSeries.filter(
      (series) => series.config.channelId === item.snippet.channelId && series.order.includes(item.id),
    )
    const speakers = [
      ...new Map(
        memberships.flatMap(({ config }) =>
          config.speaker ? [[config.speaker.id, config.speaker.name]] : [],
        ),
      ),
    ]
    const [speakerId, speaker] = speakers.length === 1 ? speakers[0] : [null, null]
    const thumbnail = item.snippet.thumbnails.medium?.url ?? item.snippet.thumbnails.default?.url ?? null
    const validThumbnail = summarySchema.shape.thumbnail.safeParse(thumbnail)
    const normalized = lectureSchema.parse({
      id: `youtube-${item.id}`,
      mediaType: 'video',
      title: item.snippet.title,
      speaker,
      speakerId,
      sourceName: `YouTube · ${channels.get(item.snippet.channelId)}`,
      description: item.snippet.description,
      thumbnail: validThumbnail.success ? validThumbnail.data : null,
      durationSeconds: durationSeconds(item.contentDetails.duration),
      publishedAt: item.snippet.publishedAt,
      sourceUrl: youtubeUrl(item.id),
      playbackReference: item.id,
      categories: [
        ...new Set([
          ...(discovered.get(item.id) ?? []),
          ...memberships.flatMap(({ config }) => config.categories ?? []),
        ]),
      ],
      seriesIds: memberships.map((series) => series.item.id),
      availability: item.contentDetails.regionRestriction ? 'region-restricted' : 'available',
      checkedAt: generatedAt,
    })
    playable.set(item.id, normalized)
  }
  const series = orderedSeries.map(({ item, config, order }) =>
    seriesSchema.parse({
      id: item.id,
      title: item.snippet.title,
      speaker: config.speaker?.name ?? null,
      description: item.snippet.description,
      total: item.contentDetails.itemCount,
      episodes: order.map((id) => ({
        id: `youtube-${id}`,
        item: playable.has(id) ? summarySchema.parse(playable.get(id)) : null,
      })),
    }),
  )
  return { ...buildCatalog([...playable.values()], series, generatedAt), videoCandidates: entries.size }
}

function buildCatalog(items, series, generatedAt) {
  const sorted = items.toSorted(
    (a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? '') || a.id.localeCompare(b.id),
  )
  const index = sorted.map((item) => summarySchema.parse(item))
  const available = index.filter((item) => item.availability === 'available')
  const audio = index.filter((item) => item.mediaType === 'audio')
  const home = {
    latest: available.slice(0, 4),
    short: available.filter((item) => item.durationSeconds && item.durationSeconds <= 900).slice(0, 4),
    audio: audio.slice(0, 4),
    series: series.map(({ id, title, speaker, total }) => ({ id, title, speaker, total })),
    counts: { video: index.length - audio.length, audio: audio.length },
  }
  return { home, index, items: sorted, series, generatedAt }
}

function keyForTitle(value) {
  return value
    .normalize('NFKC')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[\p{Pd}\s]+/gu, ' ')
    .trim()
}

async function main() {
  const key = process.env.YOUTUBE_DATA_API_KEY
  if (!key) throw new Error('YOUTUBE_DATA_API_KEY is needed to refresh the video catalog')
  const project = await realpath(fileURLToPath(new URL('../', import.meta.url)))
  const publicDir = resolve(project, 'public')
  if ((await realpath(publicDir)) !== publicDir)
    throw new Error('The public catalog directory must be inside the project')
  const target = resolve(publicDir, 'lecture-data')
  const generatedAt = new Date().toISOString()
  const api = createYouTubeClient(key)
  const catalog = await makeCatalog(api, sources, generatedAt, categoryTerms)
  if (!catalog.items.length)
    throw new Error('YouTube returned no playable records. The previous catalog is preserved.')
  const archive = await readFile(new URL('../src/features/lectures/catalog.ts', import.meta.url), 'utf8')
  const legacyIds = [...new Set([...archive.matchAll(/url: '([\w-]{11})\?si=/g)].map((entry) => entry[1]))]
  const audit = await videosById(api, legacyIds)
  const legacy = Object.fromEntries(
    Object.entries(Object.groupBy(legacyIds, (id) => classify(audit.get(id)))).map(([status, ids]) => [
      status,
      ids.length,
    ]),
  )
  const staging = await mkdtemp(join(publicDir, '.lecture-data-'))
  const previous = `${staging}-previous`
  const put = async (name, data) => {
    const path = join(staging, `${name}.json`)
    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, JSON.stringify({ generatedAt: catalog.generatedAt, data }), 'utf8')
  }
  try {
    const groups = Object.fromEntries(
      Object.keys(categoryTerms).map((key) => [
        key,
        catalog.index.filter((item) => item.categories.includes(key)),
      ]),
    )
    const mixed = new Map()
    for (let row = 0; row < Math.max(...Object.values(groups).map((items) => items.length)); row++)
      for (const items of Object.values(groups)) if (items[row]) mixed.set(items[row].id, items[row])
    for (const item of catalog.index) mixed.set(item.id, item)
    for (const [key, items] of Object.entries({ ...groups, all: [...mixed.values()] }))
      for (let offset = 0; offset < Math.max(1, items.length); offset += 12)
        await put('categories/' + key + '/' + offset, {
          items: items.slice(offset, offset + 12),
          nextPageToken: offset + 12 < items.length ? offset + 12 : null,
        })
    await put('index', catalog.index)
    for (const item of catalog.items) await put(`items/${item.id}`, item)
    await replaceGeneratedCatalog(staging, target, previous)
  } finally {
    await rm(staging, { recursive: true, force: true })
  }
  await rm(previous, { recursive: true, force: true })
  console.log(
    JSON.stringify(
      {
        video: catalog.index.length,
        videoCandidates: catalog.videoCandidates,
        apiRequests: api.calls,
        categories: Object.fromEntries(Object.keys(categoryTerms).map(key => [key, catalog.index.filter(item => item.categories.includes(key)).length])),
        legacy,
      },
      null,
      2,
    ),
  )
}

// Publishing runs before the static site build. Back up the last cache before replacing it.
async function replaceGeneratedCatalog(staging, target, previous) {
  const current = await lstat(target).catch((error) => {
    if (error.code === 'ENOENT') return null
    throw error
  })
  if (current && (!current.isDirectory() || current.isSymbolicLink()))
    throw new Error('Invalid generated catalog path')
  if (current) await cp(target, previous, { recursive: true })
  try {
    await rm(target, { recursive: true, force: true })
    await cp(staging, target, { recursive: true })
  } catch (error) {
    await rm(target, { recursive: true, force: true })
    if (current) await cp(previous, target, { recursive: true })
    throw error
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
}
