import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { request } from '@/shared/api'
import { normalize } from '@/shared/ui'

export const duaGroups = {
  quran: 'أدعية من القرآن',
  prophetic: 'أدعية نبوية',
  other: 'أدعية أخرى',
}

export const duaTopics = {
  forgiveness: 'الاستغفار',
  distress: 'الهم والكرب',
  guidance: 'الهداية',
  knowledge: 'طلب العلم',
  gratitude: 'الشكر والحمد',
  protection: 'الحفظ والاستعاذة',
  parents: 'الوالدان',
  children: 'الأبناء',
  marriage: 'الزواج والأسرة',
  illness: 'المرض والشفاء',
  grief: 'الفقد والمصائب',
  business: 'الرزق والعمل',
  prayer: 'أثناء الصلاة',
  night_prayer: 'قيام الليل والوتر',
  quran_recitation: 'تلاوة القرآن',
  wudu: 'الوضوء والطهارة',
  masjid: 'المسجد',
  hajj: 'الحج والعمرة',
  travel: 'السفر',
  home: 'المنزل',
  food: 'الطعام والشراب',
  weather: 'المطر والرياح',
} as const

type DuaTopic = keyof typeof duaTopics
const duaTopicIds = Object.keys(duaTopics) as DuaTopic[]

export const duaSchema = z.object({
  id: z.int().positive(),
  text: z.string().min(1),
  reference: z.string(),
  group: z.enum(['quran', 'prophetic', 'other']),
  topic: z.enum(duaTopicIds).optional(),
})

export type Dua = z.infer<typeof duaSchema>
const supplication = z.object({
  id: z.int().positive(),
  arabic: z.string().trim().min(1),
  category: z.string(),
  reference: z.string().nullish(),
  source: z.string().nullish(),
  same_as: z.int().nullish(),
})

const remembranceCategories = new Set(['morning', 'evening', 'sleep', 'after_prayer', 'dhikr'])
// Entries verified to already occur in the four sections of the site's Adhkar collection.
const shownInAdhkar = new Set([16, 28, 40, 41, 45, 68, 76, 107, 124])
const quranReference = /^Quran\s+\d+:\d+(?:[-–]\d+)?$/i
const hadithReference =
  /^(?:Sahih\s|Sunan\s|Jami\s|Abu Dawud\b|At-Tirmidhi\b|An-Nasai\b|Ibn Majah\b|Musnad\s|Al-Muwatta\b)/i

const catalog = z
  .object({ success: z.literal(true), data: z.object({ duas: z.array(supplication) }) })
  .transform(({ data }) => {
    const seen = new Set<string>()
    return data.duas.flatMap((entry): Dua[] => {
      if (remembranceCategories.has(entry.category) || shownInAdhkar.has(entry.id) || entry.same_as) return []
      const textKey = normalize(entry.arabic).replace(/[^\p{L}\p{N}]/gu, '')
      if (seen.has(textKey)) return []
      seen.add(textKey)
      const reference = entry.reference?.trim() || entry.source?.trim() || ''
      const group = quranReference.test(reference)
        ? 'quran'
        : hadithReference.test(reference)
          ? 'prophetic'
          : 'other'
      const topic = Object.hasOwn(duaTopics, entry.category) ? (entry.category as DuaTopic) : undefined
      return [{ id: entry.id, text: entry.arabic, reference, group, topic }]
    })
  })

export function useDuas(enabled: boolean) {
  return useQuery({
    queryKey: ['duas', 'ummahapi'],
    queryFn: ({ signal }) =>
      request('https://ummahapi.com/api/duas', catalog, AbortSignal.any([signal, AbortSignal.timeout(8000)])),
    enabled,
    staleTime: 60 * 60_000,
    gcTime: 2 * 60 * 60_000,
    retry: false,
  })
}
