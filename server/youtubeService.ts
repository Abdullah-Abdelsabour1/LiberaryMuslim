import { lectureSchema, videoId, youtubeUrl } from '../src/features/lectures/model.js'
import { isLectureCategory, lectureCategories } from '../src/features/lectures/categories.js'
import { YoutubeError, youtube } from './youtubeApi.js'

const playlistId = /^[\w-]{10,100}$/
const channelId = /^UC[\w-]{22}$/
const defaultChannel = 'UCah56qawts736uNxZA3inLQ'

type Page<T> = { items: T[]; nextPageToken?: string }
type Video = {
  id: string
  snippet: {
    title: string
    description: string
    channelTitle: string
    liveBroadcastContent: string
    thumbnails?: Record<string, { url: string }>
  }
  contentDetails: {
    duration: string
    regionRestriction?: { allowed?: string[]; blocked?: string[] }
    contentRating?: { ytRating?: string }
  }
  status: { privacyStatus: string; embeddable: boolean }
}

function normalizeVideo(item: Video) {
  const { snippet, contentDetails, status } = item
  if (
    !videoId.test(item.id) ||
    status.privacyStatus !== 'public' ||
    !status.embeddable ||
    snippet.liveBroadcastContent !== 'none' ||
    contentDetails.contentRating?.ytRating === 'ytAgeRestricted' ||
    contentDetails.regionRestriction?.allowed?.length === 0
  )
    return []
  const parts = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(contentDetails.duration)
  const duration = parts
    ? parts.slice(1).reduce((sum, value, i) => sum + Number(value ?? 0) * [86400, 3600, 60, 1][i], 0)
    : 0
  const thumbs = snippet.thumbnails
  const thumbnail = thumbs?.medium?.url ?? thumbs?.high?.url ?? thumbs?.default?.url
  const checkedThumbnail = lectureSchema.shape.thumbnail.safeParse(thumbnail)
  const result = lectureSchema.safeParse({
    id: item.id,
    title: snippet.title,
    description: snippet.description,
    sourceName: snippet.channelTitle,
    thumbnail: checkedThumbnail.success ? checkedThumbnail.data : null,
    durationSeconds: duration || null,
    sourceUrl: youtubeUrl(item.id),
    availability: contentDetails.regionRestriction ? 'region-restricted' : 'available',
  })
  return result.success ? [result.data] : []
}

async function videos(ids: string[], key: string) {
  const unique = [...new Set(ids.filter((id) => videoId.test(id)))]
  if (!unique.length) return []
  const page = await youtube<Page<Video>>(
    'videos',
    {
      part: 'snippet,contentDetails,status',
      id: unique.toSorted().join(','),
    },
    key,
  )
  const byId = new Map(page.items.flatMap(normalizeVideo).map((item) => [item.id, item]))
  return unique.flatMap((id) => byId.get(id) ?? [])
}

function result(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

export async function handleYoutube(request: Request, env = process.env): Promise<Response> {
  if (request.method !== 'GET') return result({ error: 'invalidRequest' }, 405)
  const params = new URL(request.url).searchParams
  const mode = params.get('mode') ?? 'feed'
  const key = env.YOUTUBE_DATA_API_KEY?.trim()
  if (!key) return result({ error: 'missingKey', variable: 'YOUTUBE_DATA_API_KEY' }, 503)
  const channel = env.YOUTUBE_LECTURES_CHANNEL_ID?.trim() || defaultChannel
  if (!channelId.test(channel)) return result({ error: 'invalidChannel' }, 503)
  const token = params.get('pageToken') ?? ''
  const pagination: Record<string, string> = token ? { pageToken: token } : {}
  if (token.length > 512 || (token && !/^[\w=+/.-]+$/.test(token)))
    return result({ error: 'invalidRequest' }, 400)

  try {
    if (mode === 'video' || mode === 'videos') {
      const ids = (params.get('id') ?? '').split(',')
      if (ids.length > (mode === 'video' ? 1 : 50) || ids.some((id) => !videoId.test(id)))
        return result({ error: 'invalidRequest' }, 400)
      const items = await videos(ids, key)
      if (mode === 'video') return items.length ? result(items[0]) : result({ error: 'unavailable' }, 404)
      return result(items)
    }
    if (mode === 'playlists') {
      const page = await youtube<Page<{ id: string; snippet: { title: string } }>>(
        'playlists',
        {
          part: 'snippet',
          channelId: channel,
          maxResults: '25',
          ...pagination,
        },
        key,
      )
      return result({
        items: page.items
          .filter((item) => playlistId.test(item.id))
          .map((item) => ({
            id: item.id,
            title: item.snippet.title,
          })),
        nextPageToken: page.nextPageToken ?? null,
      })
    }
    if (mode !== 'feed') return result({ error: 'invalidRequest' }, 400)

    const playlist = params.get('playlist') ?? ''
    const category = params.get('category') ?? ''
    const q = (params.get('q') ?? '').trim()
    if (
      q.length > 120 ||
      (category && !isLectureCategory(category)) ||
      (playlist && (!playlistId.test(playlist) || q || category))
    )
      return result({ error: 'invalidRequest' }, 400)

    const topic = isLectureCategory(category) ? lectureCategories[category] : undefined
    const searchTerm = topic ? (q ? q + ' ' + topic.label : topic.query) : q
    const page = playlist
      ? await youtube<Page<{ contentDetails: { videoId: string } }>>(
          'playlistItems',
          {
            part: 'contentDetails',
            playlistId: playlist,
            maxResults: '12',
            ...pagination,
          },
          key,
        ).then((data) => ({
          ids: data.items.map((item) => item.contentDetails.videoId),
          nextPageToken: data.nextPageToken,
        }))
      : await youtube<Page<{ id: { videoId?: string } }>>(
          'search',
          {
            part: 'snippet',
            channelId: channel,
            q: searchTerm || 'محاضرات إسلامية|دروس دينية|مجالس القرآن',
            type: 'video',
            order: 'relevance',
            maxResults: '12',
            relevanceLanguage: 'ar',
            videoEmbeddable: 'true',
            safeSearch: 'strict',
            ...pagination,
          },
          key,
        ).then((data) => ({
          ids: data.items.flatMap((item) => item.id.videoId ?? []),
          nextPageToken: data.nextPageToken,
        }))
    return result({
      items: await videos(page.ids, key),
      nextPageToken: page.nextPageToken ?? null,
    })
  } catch (failure) {
    const error = failure instanceof YoutubeError ? failure : new YoutubeError('upstream', 502)
    return result({ error: error.code }, error.status)
  }
}
