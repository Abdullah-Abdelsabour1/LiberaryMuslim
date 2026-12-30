import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { library, request, useResource } from './api'
import { normalize } from './ui'

const remembrance = z.object({ text: z.string().min(1), count: z.int().positive() })
const section = z.array(remembrance).min(1)
const additionalSection = section.optional().catch(undefined)
const adhkar = z
  .object({
    morning_azkar: section,
    evening_azkar: section,
    sleep_azkar: section,
    prayer_later_azkar: section,
    adhan_azkar: additionalSection,
    wudu_azkar: additionalSection,
    mosque_azkar: additionalSection,
    food_azkar: additionalSection,
    wake_up_azkar: z
      .array(remembrance.extend({ id: z.int() }))
      .optional()
      .catch(undefined),
  })
  .transform(({ wake_up_azkar, ...groups }) => {
    const wakeUp = wake_up_azkar?.find(({ id }) => id === 1)
    if (wakeUp && !groups.morning_azkar.some(({ text }) => text.trim() === wakeUp.text.trim())) {
      groups.morning_azkar = [...groups.morning_azkar, wakeUp]
    }
    return groups
  })
const names = z
  .array(z.object({ id: z.coerce.number(), name: z.string().min(1), text: z.string().min(1) }))
  .min(1)
  .transform((entries) =>
    entries.map((entry) =>
      entry.id === 91 && normalize(entry.name) === 'المنتقم' ? { ...entry, id: 81 } : entry,
    ),
  )

export function useAdhkar() {
  const url = 'https://quran.yousefheiba.com/api/azkar'
  return useQuery({
    queryKey: ['worship-content', url, 'adhkar-categories'],
    queryFn: ({ signal }) => request(url, adhkar, signal),
    staleTime: 60 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  })
}

export function useDivineNames() {
  return useResource(library + '/NameOfAllah/', names)
}
