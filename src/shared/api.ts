import { useQuery, queryOptions } from '@tanstack/react-query'
import type { ZodType } from 'zod'
export const quran = import.meta.env.VITE_QURAN_URL || 'https://api.alquran.cloud/v1'
export const library = import.meta.env.VITE_LIBRARY_URL || 'https://abdullah-abdelsabour1.github.io'
export const audioApi = import.meta.env.VITE_AUDIO_URL || 'https://mp3quran.net/api/v3'
export const prayerApi = import.meta.env.VITE_PRAYER_URL || 'https://api.aladhan.com/v1'
export async function request<T>(url: string, schema: ZodType<T>, signal: AbortSignal) {
  const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(20000)]) })
  if (!response.ok) throw new Error('HTTP ' + response.status)
  return schema.parse(await response.json())
}
export const resourceKey = (url: string) => ['library', url] as const
export function useResource<T>(url: string, schema: ZodType<T>, enabled = true, staleTime = 3600000) {
  return useQuery(
    queryOptions({
      queryKey: resourceKey(url),
      enabled,
      staleTime,
      queryFn: ({ signal }) => request(url, schema, signal),
    }),
  )
}
