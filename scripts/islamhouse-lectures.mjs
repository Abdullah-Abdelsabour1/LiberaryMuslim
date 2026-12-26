import { z } from 'zod'
import {
  allowedUrl,
  islamHouseUrl,
  lectureSchema,
  seriesSchema,
  summarySchema,
} from '../src/features/lectures/model.ts'

const apiBase = 'https://api3.islamhouse.com/v3'
const publicKey = 'paV29H2gm56kvLP'
const fileHosts = new Set(['d1.islamhouse.com'])
const attachment = z.object({
  order: z.number().int().nonnegative(),
  extension_type: z.string(),
  url: z.string(),
  description: z.string().nullish(),
  title: z.string().nullish(),
  duration: z.string().nullish(),
})
const sourceItem = z.object({
  id: z.number().int().positive(),
  title: z.string().min(1),
  type: z.literal('audios'),
  source_language: z.literal('ar'),
  add_date: z.number().int().positive().nullish(),
  description: z.string().nullish(),
  prepared_by: z
    .array(z.object({ id: z.number().int().positive(), title: z.string(), kind: z.string() }))
    .default([]),
  attachments: z.array(attachment),
})
const detail = z.union([sourceItem, z.object({ data: sourceItem }).transform((result) => result.data)])

function duration(value) {
  if (!value || !/^\d+(?::[0-5]\d){1,2}$/.test(value)) return null
  return value.split(':').reduce((total, part) => total * 60 + Number(part), 0) || null
}

async function getResponse(url, fetcher, headers) {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    let response
    try {
      response = await fetcher(url, { headers, redirect: 'error', signal: AbortSignal.timeout(16000) })
    } catch {
      if (attempt) throw new Error(`IslamHouse network request failed for ${new URL(url).hostname}`)
    }
    const delay = response?.headers.get('retry-after')
    const wait = delay ? (/^\d+$/.test(delay) ? Number(delay) * 1000 : Date.parse(delay) - Date.now()) : 600
    if (
      response &&
      (attempt || (response.status !== 429 && response.status < 500) || !Number.isFinite(wait) || wait > 5000)
    )
      return response
    await response?.body?.cancel()
    await new Promise((done) => setTimeout(done, Math.max(0, wait)))
  }
}

async function supportsAudioRange(url, fetcher) {
  const response = await getResponse(url, fetcher, { Range: 'bytes=0-0' })
  try {
    if (response.status === 429 || response.status >= 500)
      throw new Error(`IslamHouse audio HTTP ${response.status}`)
    return (
      response.status === 206 &&
      /^audio\/(?:mpeg|mp3)(?:\s*;|$)/i.test(response.headers.get('content-type') ?? '') &&
      /^bytes 0-0\/[1-9]\d*$/i.test(response.headers.get('content-range') ?? '')
    )
  } finally {
    await response.body?.cancel()
  }
}

export async function readIslamHouseLectures(selections, generatedAt, fetcher = fetch) {
  const items = []
  const series = []
  const seenFiles = new Set()
  for (const selection of selections) {
    const response = await getResponse(
      `${apiBase}/${publicKey}/main/get-item/${selection.id}/ar/json`,
      fetcher,
    )
    if (response.status === 404 || response.status === 410) continue
    if (!response.ok) throw new Error(`IslamHouse item ${selection.id}: HTTP ${response.status}`)
    const entry = detail.parse(await response.json())
    if (entry.id !== selection.id) throw new Error('IslamHouse material ID mismatch')
    const mp3Files = entry.attachments.filter((file) => file.extension_type.toUpperCase() === 'MP3')
    const files = [...new Map(mp3Files.map((file) => [file.order, file])).values()].sort(
      (a, b) => a.order - b.order,
    )
    const seriesId = `islamhouse-${entry.id}`
    const hasSeries = files.length > 1
    const episodeResults = []
    const credited = entry.prepared_by.find(
      (person) => person.kind === 'speaker' || person.kind === 'lecturer',
    )
    const authors = entry.prepared_by
      .filter((person) => person.kind === 'author' && person.title.trim())
      .map((person) => ({ id: `islamhouse-author-${person.id}`, name: person.title }))
    const checkedFiles = []
    for (let offset = 0; offset < files.length; offset += 3) {
      const batch = await Promise.all(
        files.slice(offset, offset + 3).map(async (file) => ({
          file,
          playable:
            allowedUrl(file.url, fileHosts) &&
            !seenFiles.has(file.url) &&
            (await supportsAudioRange(file.url, fetcher)),
        })),
      )
      checkedFiles.push(...batch)
    }
    for (const { file, playable } of checkedFiles) {
      const id = `islamhouse-${entry.id}-${file.order}`
      if (!playable || seenFiles.has(file.url)) {
        episodeResults.push({ id, item: null })
        continue
      }
      const item = lectureSchema.parse({
        id,
        mediaType: 'audio',
        title: hasSeries
          ? file.description || file.title || `${entry.title} (${file.order + 1})`
          : entry.title,
        speaker: credited?.title ?? null,
        speakerId: credited ? `islamhouse-author-${credited.id}` : null,
        sourceName: authors.length
          ? `دار الإسلام · تأليف ${authors.map((author) => author.name).join('، ')}`
          : 'دار الإسلام',
        authors,
        thumbnail: null,
        durationSeconds: duration(file.duration),
        publishedAt: entry.add_date ? new Date(entry.add_date * 1000).toISOString() : null,
        categories: selection.categories,
        seriesIds: hasSeries ? [seriesId] : [],
        availability: 'available',
        seriesTitle: hasSeries ? entry.title : undefined,
        description: entry.description ?? '',
        sourceUrl: islamHouseUrl(id),
        playbackReference: file.url,
        checkedAt: generatedAt,
      })
      items.push(item)
      episodeResults.push({ id, item: summarySchema.parse(item) })
      seenFiles.add(file.url)
    }
    if (hasSeries && episodeResults.some((episode) => episode.item))
      series.push(
        seriesSchema.parse({
          id: seriesId,
          title: entry.title,
          speaker: credited?.title ?? null,
          description: entry.description ?? '',
          total: episodeResults.length,
          episodes: episodeResults,
        }),
      )
  }
  return { items, series }
}
