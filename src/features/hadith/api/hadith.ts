import { z } from 'zod'
const optionalText = z.string().nullish()
export const categorySchema = z.object({
  id: z.number().int(),
  slug: z.string().min(1),
  title: z.string(),
  hadiths_count: z.number().int().nonnegative().optional(),
})
const safeUrl = z
  .string()
  .url()
  .refine((v) => v.startsWith('https://'))
const raw = z.object({
  id: z.number().int(),
  arabic: z.object({
    title: optionalText,
    text: z.string().min(1),
    full: optionalText,
    explanation: optionalText,
  }),
  source: z.object({
    attribution: optionalText,
    grade: optionalText,
    reference: optionalText,
    name: optionalText,
    hadeethenc_url: safeUrl.nullish(),
    url: safeUrl.nullish(),
  }),
  categories: z.array(categorySchema).default([]),
  url: safeUrl,
})
export const hadithSchema = z.object({
  id: z.number().int(),
  text: z.string().min(1),
  complete: z.boolean(),
  title: optionalText,
  explanation: optionalText,
  attribution: optionalText,
  grade: optionalText,
  reference: optionalText,
  source: optionalText,
  sourceUrl: safeUrl.nullish(),
  url: safeUrl,
  categories: z.array(categorySchema),
})
export type Hadith = z.infer<typeof hadithSchema>
export type Category = z.infer<typeof categorySchema>
export function mapHadith(value: unknown): Hadith {
  const h = raw.parse(value)
  return {
    id: h.id,
    text: h.arabic.full || h.arabic.text,
    complete: !!h.arabic.full,
    title: h.arabic.title,
    explanation: h.arabic.explanation,
    attribution: h.source.attribution,
    grade: h.source.grade,
    reference: h.source.reference,
    source: h.source.name,
    sourceUrl: h.source.hadeethenc_url || h.source.url,
    url: h.url,
    categories: h.categories,
  }
}
let blockedUntil = 0
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}
async function request(path: string, params: Record<string, string>, signal?: AbortSignal) {
  if (Date.now() < blockedUntil) throw new ApiError(429, 'تم بلوغ حد الطلبات. انتظر قليلاً ثم حاول مجدداً.')
  const response = await fetch(
    'https://hadithshare.com/api/v1/' + path + '?' + new URLSearchParams({ lang: 'ar', ...params }),
    {
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15000)]) : AbortSignal.timeout(15000),
      cache: path.endsWith('/random') ? 'no-store' : 'default',
    },
  )
  if (response.status === 429) {
    const seconds = Number(response.headers.get('Retry-After') || 60)
    blockedUntil = Date.now() + (Number.isFinite(seconds) ? Math.max(1, seconds) : 60) * 1000
    throw new ApiError(429, 'تم بلوغ حد الطلبات. انتظر قليلاً ثم حاول مجدداً.')
  }
  if (!response.ok)
    throw new ApiError(
      response.status,
      response.status === 404 ? 'المحتوى غير موجود.' : 'تعذر الاتصال بمصدر الأحاديث.',
    )
  return (await response.json()) as unknown
}
export async function getItem(id: string, signal?: AbortSignal) {
  return mapHadith(
    z.object({ data: z.unknown() }).parse(await request('hadiths/' + encodeURIComponent(id), {}, signal))
      .data,
  )
}
export async function getCategories(signal?: AbortSignal) {
  return z.object({ data: z.array(categorySchema) }).parse(await request('categories', {}, signal)).data
}
export type Filters = { q: string; category: string; grade: string; page: number }
export async function getList(f: Filters, signal?: AbortSignal) {
  const params: Record<string, string> = { page: String(f.page), per_page: '12' }
  if (f.q) params.q = f.q
  else {
    if (f.category) params.category = f.category
    if (f.grade) params.grade = f.grade
  }
  const result = z
    .object({
      data: z.array(z.unknown()),
      meta: z.object({
        current_page: z.number().int(),
        last_page: z.number().int(),
        total: z.number().int(),
      }),
    })
    .parse(await request(f.q ? 'search' : 'hadiths', params, signal))
  return { items: result.data.map(mapHadith), meta: result.meta }
}
