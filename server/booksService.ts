import { z, type ZodType } from 'zod'
import {
  bookCategories,
  bookIdSchema,
  type Book,
  type BookCategory,
  type BookPage,
} from '../src/features/books/bookCatalog.js'

// IslamHouse publishes this identifier as part of its public API examples.
const publicCatalog = 'paV29H2gm56kvLPy'
const batch = 12
const searchBatch = 50
const cacheLifetime = 5 * 60_000
const cacheHeaders = { 'Cache-Control': 'public, max-age=60, s-maxage=300' }
const errorHeaders = { 'Cache-Control': 'no-store' }
const optionalText = z.string().nullish()
const itemSchema = z.object({
  id: z.int().positive(),
  type: z.string(),
  title: z.string().min(1),
  description: optionalText,
  full_description: optionalText,
  image: optionalText,
  prepared_by: z.array(z.object({ title: z.string(), kind: optionalText })).nullish(),
  attachments: z
    .array(
      z.object({
        extension_type: optionalText,
        description: optionalText,
        size: optionalText,
        url: z.string(),
      }),
    )
    .nullish(),
})
const pageSchema = z.object({
  data: z.array(itemSchema),
  links: z.object({ pages_number: z.coerce.number().int().nonnegative() }),
})

type CatalogResult = Book | BookPage
const cache = new Map<string, { value: CatalogResult; expires: number }>()
const inFlight = new Map<string, Promise<CatalogResult>>()

class BooksError extends Error {
  readonly status: number
  readonly retryAfter?: string

  constructor(status: number, retryAfter?: string) {
    super('IslamHouse HTTP ' + status)
    this.status = status
    this.retryAfter = retryAfter
  }
}

async function source<T>(path: string, schema: ZodType<T>) {
  const key = process.env.ISLAMHOUSE_API_KEY || publicCatalog
  const response = await fetch(
    'https://api3.islamhouse.com/v3/' + encodeURIComponent(key) + '/main/' + path,
    {
      signal: AbortSignal.timeout(8500),
      redirect: 'error',
    },
  )
  if (!response.ok) throw new BooksError(response.status, response.headers.get('retry-after') ?? undefined)
  const document: unknown = await response.json()
  if (typeof document === 'object' && document && 'error' in document) {
    const error = String(document.error)
    if (/there is no data/i.test(error)) throw new BooksError(404)
    if (/rate limit|too many requests/i.test(error)) throw new BooksError(429)
  }
  return schema.parse(document)
}

function assetURL(value: string | null | undefined) {
  if (!value) return null
  try {
    const url = new URL(value)
    const official = url.hostname === 'islamhouse.com' || url.hostname.endsWith('.islamhouse.com')
    return url.protocol === 'https:' && official && !url.port && !url.username && !url.password ? url : null
  } catch {
    return null
  }
}

function toBook(item: z.infer<typeof itemSchema>): Book {
  const author = (item.prepared_by ?? [])
    .filter(({ kind }) => kind === 'author')
    .map(({ title }) => title)
    .join('، ')
  const files = (item.attachments ?? []).flatMap((attachment, index) => {
    const url = assetURL(attachment.url)
    if (!url || attachment.extension_type?.toLowerCase() !== 'pdf' || !/\.pdf$/i.test(url.pathname)) return []
    return [
      {
        url: url.href,
        label:
          attachment.description?.trim() ||
          (item.attachments?.length === 1 ? item.title : 'ملف ' + (index + 1)),
        size: attachment.size ?? '',
      },
    ]
  })
  return {
    id: String(item.id),
    title: item.title,
    author,
    description: (item.full_description || item.description || '').replace(/<[^>]*>/g, ' ').trim(),
    image: assetURL(item.image)?.href ?? null,
    files: [...new Map(files.map((file) => [file.url, file])).values()],
  }
}

const searchText = (value: string) =>
  value
    .normalize('NFKD')
    .replace(/[\p{M}ـ]/gu, '')
    .toLowerCase()

async function getPage(category: BookCategory, page: number, searching: boolean): Promise<BookPage> {
  const size = searching ? searchBatch : batch
  const selected = bookCategories[category]
  const resource = 'sourceId' in selected ? 'get-category-items/' + selected.sourceId + '/books' : 'books'
  try {
    const result = await source(resource + '/ar/ar/' + page + '/' + size + '/json', pageSchema)
    return {
      items: result.data.filter((item) => item.type === 'books').map(toBook),
      pages: result.links.pages_number,
    }
  } catch (error) {
    if (error instanceof BooksError && error.status === 404) return { items: [], pages: 0 }
    throw error
  }
}

async function getBook(id: string) {
  const item = await source('get-item/' + id + '/ar/json', itemSchema)
  if (item.type !== 'books' || String(item.id) !== id) throw new BooksError(404)
  return toBook(item)
}

async function cached(key: string, fetchResult: () => Promise<CatalogResult>) {
  const saved = cache.get(key)
  if (saved && saved.expires > Date.now()) return saved.value
  const pending = inFlight.get(key)
  if (pending) return pending
  const job = fetchResult()
  inFlight.set(key, job)
  try {
    const value = await job
    cache.delete(key)
    const oldest = cache.keys().next().value
    if (cache.size >= 90 && oldest) cache.delete(oldest)
    cache.set(key, { value, expires: Date.now() + cacheLifetime })
    return value
  } finally {
    inFlight.delete(key)
  }
}

export async function handleBooks(request: Request) {
  if (request.method !== 'GET')
    return Response.json(
      { error: 'methodNotAllowed' },
      { status: 405, headers: { ...errorHeaders, Allow: 'GET' } },
    )
  const params = new URL(request.url).searchParams
  const id = params.get('id')
  const category = params.get('category') ?? 'All'
  const query = (params.get('q') ?? '').trim()
  const page = Number(params.get('page') ?? '1')
  if (
    (id !== null && !bookIdSchema.safeParse(id).success) ||
    !Object.hasOwn(bookCategories, category) ||
    query.length > 100 ||
    !Number.isInteger(page) ||
    page < 1 ||
    page > 1000
  ) {
    return Response.json({ error: 'invalidRequest' }, { status: 400, headers: errorHeaders })
  }
  try {
    if (id) return Response.json(await cached('book:' + id, () => getBook(id)), { headers: cacheHeaders })
    const result = (await cached(JSON.stringify([category, page, Boolean(query)]), () =>
      getPage(category as BookCategory, page, Boolean(query)),
    )) as BookPage
    const words = searchText(query).split(/\s+/).filter(Boolean)
    const items = words.length
      ? result.items.filter((book) => {
          const haystack = searchText(book.title + ' ' + book.author)
          return words.every((word) => haystack.includes(word))
        })
      : result.items
    return Response.json({ items, pages: result.pages }, { headers: query ? errorHeaders : cacheHeaders })
  } catch (error) {
    const status = error instanceof BooksError && [404, 429].includes(error.status) ? error.status : 502
    const headers = new Headers(errorHeaders)
    if (error instanceof BooksError && error.retryAfter) headers.set('Retry-After', error.retryAfter)
    return Response.json(
      { error: status === 429 ? 'rateLimited' : status === 404 ? 'notFound' : 'sourceUnavailable' },
      { status, headers },
    )
  }
}
