import { z } from 'zod'

export const videoId = /^[\w-]{11}$/
export const lectureSchema = z
  .object({
    id: z.string().regex(videoId),
    title: z.string().min(1),
    sourceName: z.string(),
    description: z.string(),
    thumbnail: z.url({ protocol: /^https$/, hostname: /^(i\.ytimg\.com|img\.youtube\.com)$/ }).nullable(),
    durationSeconds: z.number().positive().nullable(),
    sourceUrl: z.url(),
    availability: z.enum(['available', 'region-restricted']),
  })
  .refine((item) => item.sourceUrl === youtubeUrl(item.id))
export type Lecture = z.infer<typeof lectureSchema>
export type LectureSummary = Lecture

export function youtubeUrl(id: string) {
  return 'https://www.youtube.com/watch?v=' + id
}

export function watchPath(id: string) {
  return '/lectures/watch/' + id
}

export function durationLabel(value: number | null) {
  if (value === null) return 'مدة غير متاحة'
  const seconds = Math.floor(value)
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor(seconds / 60) % 60
  const tail = String(seconds % 60).padStart(2, '0')
  return hours ? hours + ':' + String(minutes).padStart(2, '0') + ':' + tail : minutes + ':' + tail
}
