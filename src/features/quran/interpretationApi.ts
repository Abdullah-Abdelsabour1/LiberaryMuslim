import type { QueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { request } from '@/shared/api'
import { interpretationConfig as config, tafsirEditions, type TafsirEdition } from './interpretationConfig'

export type InterpretationAddress = {
  surah: number
  ayah: number
  ordinal: number
  edition: TafsirEdition
}

const responseSchema = z.object({
  data: z.object({
    key: z.string(),
    tafsirs: z.array(z.object({ id: z.number(), language: z.string(), text: z.string() })).optional(),
  }),
})
const legacySchema = z.array(z.object({ text: z.string() }))
const supplementSchema = z.object({ surah: z.number(), ayah: z.number(), text: z.string() })

function plainText(raw: string) {
  const template = document.createElement('template')
  template.innerHTML = raw.replace(/<\/(?:p|div|li|h[1-6])\s*>|<br\b[^>]*>/gi, ' ')
  for (const item of template.content.querySelectorAll('script, style, iframe, object, template'))
    item.remove()
  return (template.content.textContent ?? '').replace(/\s+/g, ' ').trim() || null
}

export async function fetchInterpretation(
  { surah, ayah, edition, ordinal }: InterpretationAddress,
  signal: AbortSignal,
  client: QueryClient,
): Promise<string | null> {
  if (config.provider === 'legacy') {
    const url = config.legacyUrl + '/' + edition + '/'
    const corpus = await client.fetchQuery({
      queryKey: ['tafsir', 'legacy-corpus', url],
      staleTime: config.staleTime,
      gcTime: config.gcTime,
      retry: false,
      queryFn: ({ signal }) => request(url, legacySchema, signal),
    })
    signal.throwIfAborted()
    return plainText(corpus[ordinal - 1]?.text ?? '')
  }

  const address = surah + ':' + ayah
  const id = tafsirEditions[edition].bookId
  const timedSignal = AbortSignal.any([signal, AbortSignal.timeout(config.timeout)])
  const response = await fetch(config.quranpediaUrl + '/ayahs/' + address + '?tafsirs=' + id, {
    signal: timedSignal,
  })
  if (response.status === 404) return null
  if (!response.ok) throw new Error('Tafsir HTTP ' + response.status)
  const { data } = responseSchema.parse(await response.json())
  if (data.key !== address) throw new Error('Unexpected ayah in tafsir response')
  const text = plainText(
    data.tafsirs?.find((entry) => entry.id === id && entry.language === 'ar')?.text ?? '',
  )
  if (text || edition !== 'Ibnkather') return text

  // Quranpedia's Ibn Kathir edition omits some ayahs that the QUL edition groups under one passage.
  const supplement = await fetch(config.ibnKathirSupplementUrl + '/' + surah + '/' + ayah + '.json', {
    signal: timedSignal,
  })
  if (supplement.status === 404) return null
  if (!supplement.ok) throw new Error('Tafsir supplement HTTP ' + supplement.status)
  const item = supplementSchema.parse(await supplement.json())
  if (item.surah !== surah || item.ayah !== ayah) throw new Error('Unexpected ayah in tafsir supplement')
  return plainText(item.text)
}
