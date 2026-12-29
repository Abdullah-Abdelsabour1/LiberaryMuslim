import { queryOptions, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { prayerApi } from '@/shared/api'
import { order } from './clock'

export const cairo = 'Africa/Cairo'
const mihrab = 'https://mihrab-api.elghamri.se/v1'
const defaults: Record<string, string> = {
  Assiut: 'egypt:6',
  Cairo: 'egypt:1',
  Giza: 'local:giza',
  Alexandria: 'egypt:2',
  Dakahlia: 'egypt:4',
  'Red Sea': 'egypt:13',
  Beheira: 'egypt:51',
  Fayoum: 'egypt:21',
  Gharbiya: 'egypt:3',
  Ismailia: 'egypt:15',
  Menofia: 'local:menofia',
  Minya: 'egypt:9',
  Qaliubiya: 'local:qaliubiya',
  'New Valley': 'egypt:14',
  Suez: 'egypt:49',
  Aswan: 'egypt:11',
  'Beni Suef': 'egypt:8',
  'Port Said': 'egypt:48',
  Damietta: 'egypt:16',
  Sharkia: 'egypt:5',
  'South Sinai': 'egypt:28',
  'Kafr Al sheikh': 'egypt:23',
  Matrouh: 'egypt:12',
  Luxor: 'egypt:54',
  Qena: 'egypt:10',
  'North Sinai': 'egypt:50',
  Sohag: 'egypt:7',
}
export const defaultPlace = defaults.Assiut
const manualPlaces = [
  { id: 'local:giza', name: 'الجيزة', lat: 30.0131, lon: 31.2089, tz: cairo },
  { id: 'local:menofia', name: 'شبين الكوم (المنوفية)', lat: 30.554, lon: 31.01, tz: cairo },
  { id: 'local:qaliubiya', name: 'بنها (القليوبية)', lat: 30.4668, lon: 31.1842, tz: cairo },
]
const placeSchema = z.object({
  id: z.string().regex(/^egypt:\d+$/),
  name: z.string().min(1),
  lat: z.number(),
  lon: z.number(),
  tz: z.literal(cairo),
})
const mihrabOrder = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
const printed = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/)
const isoTime = z.iso.datetime({ offset: true })
const daySchema = z.object({
  date: z.string(),
  status: z.enum(['certified', 'method-only']),
  clock: z.object({ zone: z.literal(cairo) }),
  times: z.record(z.enum(mihrabOrder), z.object({ printed, instant: isoTime })),
})
const rangeSchema = z.object({ place: placeSchema, days: z.array(daySchema) })
const aladhanSchema = z.object({
  data: z.object({
    timings: z.object(
      Object.fromEntries(order.map((name) => [name, isoTime])) as Record<
        (typeof order)[number],
        typeof isoTime
      >,
    ),
    meta: z.object({ timezone: z.literal(cairo), method: z.object({ id: z.literal(5) }) }),
  }),
})
type Times = Record<(typeof order)[number], string>

export function restorePrayerPlace(value: string | null) {
  if (value && (/^egypt:\d+$/.test(value) || manualPlaces.some((place) => place.id === value))) return value
  return value && Object.hasOwn(defaults, value) ? defaults[value] : defaultPlace
}

const cairoDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: cairo,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})
export function dateInCairo(date: Date) {
  const parts = Object.fromEntries(cairoDate.formatToParts(date).map(({ type, value }) => [type, value]))
  return parts.year + '-' + parts.month + '-' + parts.day
}

async function get<T>(url: string, schema: z.ZodType<T>, signal: AbortSignal) {
  const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(5500)]) })
  if (!response.ok) throw new Error('Prayer API HTTP ' + response.status)
  return schema.parse(await response.json())
}

const locations = queryOptions({
  queryKey: ['prayer', 'egypt-places'],
  staleTime: 7 * 86400000,
  retry: false,
  queryFn: async ({ signal }) => [
    ...(await get(mihrab + '/places?authority=egypt', z.array(placeSchema).min(1), signal)),
    ...manualPlaces,
  ],
})

export function usePrayerTimes(placeId: string, now: Date | null) {
  const client = useQueryClient()
  const places = useQuery(locations)
  const date = now ? dateInCairo(now) : ''
  const result = useQuery({
    queryKey: ['prayer', 'egypt', placeId, date],
    enabled: Boolean(date),
    retry: false,
    staleTime: 6 * 60 * 60 * 1000,
    gcTime: 24 * 60 * 60 * 1000,
    queryFn: async ({ signal }) => {
      const tomorrow = new Date(Date.parse(date + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10)
      if (placeId.startsWith('egypt:')) {
        try {
          const params = new URLSearchParams({ place: placeId, from: date, to: tomorrow })
          const range = await get(mihrab + '/times?' + params, rangeSchema, signal)
          const today = range.days.find((day) => day.date === date)
          const next = range.days.find((day) => day.date === tomorrow)
          if (!today || !next || range.place.id !== placeId) throw new Error('Unexpected Egyptian calendar')
          return {
            city: range.place.name,
            times: Object.fromEntries(
              order.map((name, i) => [name, today.times[mihrabOrder[i]].printed]),
            ) as Times,
            nextFajr: next.times.fajr,
            source: today.status,
            nextFajrSource: next.status,
          }
        } catch {
          signal.throwIfAborted()
        }
      }
      const place =
        manualPlaces.find((item) => item.id === placeId) ??
        (await client.fetchQuery(locations)).find((item) => item.id === placeId)
      if (!place) throw new Error('Unknown Egyptian place')
      const params = new URLSearchParams({
        latitude: String(place.lat),
        longitude: String(place.lon),
        method: '5',
        school: '0',
        timezonestring: cairo,
        iso8601: 'true',
      })
      const request = (day: string) =>
        get(
          prayerApi + '/timings/' + day.split('-').reverse().join('-') + '?' + params,
          aladhanSchema,
          signal,
        )
      const [today, next] = await Promise.all([request(date), request(tomorrow)])
      const instant = next.data.timings.Fajr
      return {
        city: place.name,
        times: Object.fromEntries(
          order.map((name) => [name, today.data.timings[name].slice(11, 16)]),
        ) as Times,
        nextFajr: { instant, printed: instant.slice(11, 16) },
        source: 'aladhan' as const,
        nextFajrSource: 'aladhan' as const,
      }
    },
  })
  return { places, result }
}
