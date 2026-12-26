import { z } from 'zod'
export const surah = z.object({
  name: z.string(),
  number: z.number(),
  revelationType: z.string(),
  numberOfAyahs: z.number(),
})
export const chapter = z.object({
  data: surah.extend({
    ayahs: z
      .array(z.object({ number: z.number(), numberInSurah: z.number(), page: z.number(), text: z.string() }))
      .min(1),
  }),
})
export type Chapter = z.infer<typeof chapter>['data']
