import { z } from 'zod'

export const videoId = /^[\w-]{11}$/
export const lectureId = /^(?:youtube-[\w-]{11}|islamhouse-\d+-\d+)$/
export const segment = /^[a-zA-Z0-9_-]{1,100}$/
const audioHosts = new Set([
  'islamhouse.com',
  'www.islamhouse.com',
  'd1.islamhouse.com',
  'download.islamhouse.com',
])
export function allowedUrl(value: string, hosts: ReadonlySet<string>) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password && !url.port && hosts.has(url.hostname)
  } catch {
    return false
  }
}
const thumbnails = new Set(['i.ytimg.com', 'img.youtube.com'])
export const topics: Record<string, string> = {
  tafsir: 'التفسير',
  hadith: 'الحديث',
  seerah: 'السيرة',
  creed: 'العقيدة',
  fiqh: 'الفقه',
  manners: 'الأخلاق والمواعظ',
  purification: 'التزكية',
  family: 'الأسرة',
  history: 'التاريخ',
  prophets: 'قصص الأنبياء',
  worship: 'العبادات',
}

export const summarySchema = z.object({
  id: z.string().regex(lectureId),
  mediaType: z.enum(['video', 'audio']),
  title: z.string().min(1),
  speaker: z.string().nullable(),
  speakerId: z.string().regex(segment).nullable(),
  authors: z.array(z.object({ id: z.string().regex(segment), name: z.string().min(1) })).optional(),
  sourceName: z.string(),
  thumbnail: z
    .string()
    .refine((url) => allowedUrl(url, thumbnails))
    .nullable(),
  durationSeconds: z.number().positive().nullable(),
  publishedAt: z.iso.datetime({ offset: true }).nullable(),
  categories: z.array(z.string().regex(segment)),
  seriesIds: z.array(z.string().regex(segment)),
  seriesTitle: z.string().optional(),
  availability: z.enum(['available', 'region-restricted', 'unavailable', 'unknown']),
})
export const lectureSchema = summarySchema
  .extend({
    description: z.string(),
    sourceUrl: z.url(),
    playbackReference: z.string(),
    checkedAt: z.iso.datetime().nullable(),
  })
  .superRefine((item, ctx) => {
    const ok =
      item.mediaType === 'video'
        ? videoId.test(item.playbackReference) &&
          item.id === `youtube-${item.playbackReference}` &&
          item.sourceUrl === youtubeUrl(item.playbackReference)
        : item.id.startsWith('islamhouse-') &&
          allowedUrl(item.sourceUrl, audioHosts) &&
          allowedUrl(item.playbackReference, audioHosts)
    if (!ok) ctx.addIssue({ code: 'custom', message: 'Invalid media source' })
  })
const seriesSummary = z.object({
  id: z.string().regex(segment),
  title: z.string(),
  speaker: z.string().nullable(),
  total: z.number().int().nonnegative(),
})
export const seriesSchema = seriesSummary.extend({
  description: z.string(),
  episodes: z.array(z.object({ id: z.string().regex(lectureId), item: summarySchema.nullable() })),
})
export const indexSchema = z.array(summarySchema)
export type Lecture = z.infer<typeof lectureSchema>
export type LectureSummary = z.infer<typeof summarySchema>

export function youtubeUrl(id: string) {
  return `https://www.youtube.com/watch?v=${id}`
}
export function islamHouseUrl(id: string) {
  return `https://islamhouse.com/ar/audios/${id.split('-')[1]}/`
}
export function watchPath(id: string) {
  return `/lectures/watch/${id}`
}
export function durationLabel(value: number | null) {
  if (value === null) return 'مدة غير متاحة'
  const seconds = Math.floor(value)
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor(seconds / 60) % 60
  const tail = String(seconds % 60).padStart(2, '0')
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${tail}` : `${minutes}:${tail}`
}
