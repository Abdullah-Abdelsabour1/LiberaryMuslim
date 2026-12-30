import { library } from '@/shared/api'

const legacyTafsirEditions = {
  sa3dy: { label: 'تفسير السعدي', bookId: 3 },
  qortby: { label: 'تفسير القرطبي', bookId: 366 },
  waseet: { label: 'تفسير الوسيط', bookId: 321 },
  Ibnkather: { label: 'تفسير ابن كثير', bookId: 136 },
}

export const tafsirEditions = {
  ...legacyTafsirEditions,
  muyassar: { label: 'التفسير الميسر', bookId: 2012 },
  mukhtasar: { label: 'المختصر في تفسير القرآن الكريم', bookId: 2003 },
}

export type TafsirEdition = keyof typeof tafsirEditions

export const interpretationConfig = {
  provider: import.meta.env.VITE_TAFSIR_PROVIDER === 'legacy' ? 'legacy' : 'quranpedia',
  quranpediaUrl: 'https://api.quranpedia.net/v2',
  ibnKathirSupplementUrl: 'https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@v1.4.0/tafsir/ar-tafsir-ibn-kathir',
  legacyUrl: library,
  staleTime: 7 * 24 * 60 * 60 * 1000,
  gcTime: 30 * 60 * 1000,
  timeout: 7000,
  nextAyahDelay: 500,
} as const

export const availableTafsirEditions =
  interpretationConfig.provider === 'legacy' ? legacyTafsirEditions : tafsirEditions
