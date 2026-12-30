import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { z, type ZodType } from 'zod'
import { lectureSchema, videoId } from './model'
import type { LectureCategory } from './categories'

export class CatalogError extends Error {
  constructor(readonly code: string) {
    super(code)
  }
}

async function request<T>(params: Record<string, string>, schema: ZodType<T>, signal?: AbortSignal) {
  let response
  try {
    response = await fetch('/api/youtube?' + new URLSearchParams(params), { signal })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new CatalogError('network')
  }
  const data = await response.json().catch(() => null)
  if (!response.ok || !data)
    throw new CatalogError(data?.error ?? (response.ok ? 'upstream' : 'serviceUnavailable'))
  const parsed = schema.safeParse(data)
  if (!parsed.success) throw new CatalogError('upstream')
  return parsed.data
}

const options = { staleTime: 2 * 60_000, gcTime: 5 * 60_000, retry: false }
const pageSchema = <T>(schema: ZodType<T>) =>
  z.object({ items: z.array(schema), nextPageToken: z.string().nullable() })
const feedPage = pageSchema(lectureSchema)
export function useYoutubeVideos(q: string, category: LectureCategory | '') {
  return useInfiniteQuery({
    ...options,
    queryKey: ['youtube', 'feed', q, category],
    initialPageParam: '',
    queryFn: ({ pageParam, signal }) =>
      request({ mode: 'feed', q, category, pageToken: pageParam }, feedPage, signal),
    getNextPageParam: (last, _, token) =>
      last.nextPageToken && last.nextPageToken !== token ? last.nextPageToken : undefined,
  })
}

export function useLecture(id: string) {
  return useQuery({
    ...options,
    enabled: videoId.test(id),
    queryKey: ['youtube', 'video', id],
    queryFn: ({ signal }) => request({ mode: 'video', id }, lectureSchema, signal),
  })
}

export function useLectures(ids: string[]) {
  return useQuery({
    ...options,
    enabled: ids.length > 0,
    queryKey: ['youtube', 'videos', ids],
    queryFn: async ({ signal }) => {
      const items = []
      for (let i = 0; i < ids.length; i += 50) {
        items.push(
          ...(await request(
            { mode: 'videos', id: ids.slice(i, i + 50).join(',') },
            z.array(lectureSchema),
            signal,
          )),
        )
      }
      return items
    },
  })
}
