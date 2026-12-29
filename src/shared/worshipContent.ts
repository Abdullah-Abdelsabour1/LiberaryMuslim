import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { request } from './api'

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
const owner = 'abdullah-abdelsabour1'

function useWorshipContent<T>(repository: string, revision: string, schema: z.ZodType<T>) {
  return useQuery({
    queryKey: ['worship-content', repository, revision],
    staleTime: Infinity,
    gcTime: 60 * 60 * 1000,
    retry: false,
    queryFn: async ({ signal }) => {
      const path = owner + '/' + repository
      try {
        return await request(
          'https://raw.githubusercontent.com/' + path + '/' + revision + '/index.json',
          schema,
          AbortSignal.any([signal, AbortSignal.timeout(3500)]),
        )
      } catch {
        signal.throwIfAborted()
        return request(
          'https://cdn.jsdelivr.net/gh/' + path + '@' + revision + '/index.json',
          schema,
          AbortSignal.any([signal, AbortSignal.timeout(3500)]),
        )
      }
    },
  })
}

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
  return useWorshipContent('NameOfAllah', '304107fd78410cdd5aea8e7e6252a26f84fb9a45', names)
}
