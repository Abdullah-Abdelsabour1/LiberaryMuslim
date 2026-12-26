import { queryOptions, useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { z, type ZodType } from 'zod'
import { indexSchema, lectureSchema, videoId, youtubeUrl, type Lecture } from './model'
import { legacyById } from './catalog'

export class CatalogError extends Error {
  constructor(
    readonly status: number,
    readonly retryAt?: number,
  ) {
    super(`Lecture catalog ${status}`)
  }
}

const maxAge = 29 * 86400000
export async function fetchCatalog<T>(file: string, schema: ZodType<T>, signal?: AbortSignal) {
  const response = await fetch(`${import.meta.env.BASE_URL}lecture-data/${file}.json`, { signal })
  if (!response.ok) {
    const header = response.headers.get('Retry-After')
    const retryAt = header
      ? /^\d+$/.test(header)
        ? Date.now() + Number(header) * 1000
        : Date.parse(header)
      : undefined
    throw new CatalogError(response.status, retryAt)
  }
  if (!response.headers.get('content-type')?.includes('json')) throw new CatalogError(404)
  const body: unknown = await response.json()
  if (
    !body ||
    typeof body !== 'object' ||
    !('generatedAt' in body) ||
    typeof body.generatedAt !== 'string' ||
    !('data' in body)
  )
    throw new CatalogError(422)
  const generatedAt = Date.parse(body.generatedAt)
  if (
    !Number.isFinite(generatedAt) ||
    generatedAt > Date.now() + 3600000 ||
    Date.now() - generatedAt > maxAge
  )
    throw new CatalogError(410)
  const data = schema.safeParse(body.data)
  if (!data.success) throw new CatalogError(422)
  return data.data
}

const options = <T>(file: string, schema: ZodType<T>, enabled: boolean) =>
  queryOptions({
    queryKey: ['lectures', file],
    queryFn: ({ signal }) => fetchCatalog(file, schema, signal),
    enabled,
    staleTime: 5 * 60000,
    retry: (count, error) => count < 1 && (!(error instanceof CatalogError) || error.status >= 500),
  })

export const useLectureIndex = (enabled = true) => useQuery(options('index', indexSchema, enabled))
export const isVideoLecture = (id: string) => id.startsWith('youtube-') && videoId.test(id.slice(8))
export const useLecture = (id: string) => useQuery(options(`items/${id}`, lectureSchema, isVideoLecture(id)))

export function savedVideo(id: string): Lecture {
  const reference = id.slice(8)
  return {
    id,
    mediaType: 'video',
    title: 'فيديو محفوظ من YouTube',
    speaker: null,
    speakerId: null,
    sourceName: 'YouTube',
    sourceUrl: youtubeUrl(reference),
    playbackReference: reference,
    thumbnail: null,
    description: '',
    durationSeconds: null,
    publishedAt: null,
    checkedAt: null,
    categories: [],
    seriesIds: [],
    availability: 'unknown',
  }
}

export function useVideoLibrary(enabled = true) {
  const query = useLectureIndex(enabled)
  const videos = useMemo(() => {
    const entries = new Map(
      query.data
        ?.filter((item) => item.mediaType === 'video' && isVideoLecture(item.id))
        .map((item) => [item.id, item]),
    )
    for (const item of legacyById.values()) if (!entries.has(item.id)) entries.set(item.id, item)
    return [...entries.values()]
  }, [query.data])
  return { query, videos }
}

const feedPage = z.object({ items: indexSchema, nextPageToken: z.number().int().positive().nullable() })
export function useCategoryFeed(category: string, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: ['lectures', 'category', category],
    enabled,
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) =>
      fetchCatalog('categories/' + category + '/' + pageParam, feedPage, signal),
    getNextPageParam: (page) => page.nextPageToken ?? undefined,
    staleTime: 5 * 60000,
    retry: false,
  })
}
