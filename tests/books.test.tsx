import { afterEach, expect, it, vi } from 'vitest'
import { handleBooks } from '../server/booksService'
import { bookPageSchema, bookSchema } from '../src/features/books/bookCatalog'

const pdf = 'https://d1.islamhouse.com/data/book-test.pdf'
const entry = {
  id: 4321,
  type: 'books',
  title: 'كتاب اختبار',
  image: 'https://d1.islamhouse.com/data/cover-test.webp',
  prepared_by: [{ title: 'مؤلف تجريبي', kind: 'author' }],
  attachments: [
    { extension_type: 'PDF', url: pdf },
    { extension_type: 'PDF', url: 'https://example.invalid/unlicensed.pdf' },
    { extension_type: 'DOC', url: 'https://d1.islamhouse.com/data/test.doc' },
  ],
}
const local = (query: string) => new Request('http://localhost/api/books?' + query)

afterEach(() => vi.unstubAllGlobals())

it('paginates the source, filters by author and reuses a loaded search batch', async () => {
  const fetcher = vi.fn<(url: string) => Promise<Response>>(async () =>
    Response.json({ data: [entry], links: { pages_number: 3 } }),
  )
  vi.stubGlobal('fetch', fetcher)
  const params = new URLSearchParams({ category: 'Biography', page: '2', q: 'مؤلف' })
  const search = await handleBooks(local(String(params)))
  expect(search.headers.get('cache-control')).toBe('no-store')
  const page = bookPageSchema.parse(await search.json())
  expect(page.pages).toBe(3)
  expect(page.items[0]).toMatchObject({ id: '4321', image: entry.image, files: [{ url: pdf }] })
  params.set('q', 'لا توجد مطابقة')
  const next = bookPageSchema.parse(await (await handleBooks(local(String(params)))).json())
  expect(next.items).toEqual([])
  expect(fetcher).toHaveBeenCalledTimes(1)
  expect(new URL(fetcher.mock.calls[0][0]).pathname).toMatch(
    /get-category-items\/795\/books\/ar\/ar\/2\/50\/json$/,
  )
})

it('uses the details endpoint and leaves missing images and files empty', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ ...entry, image: null, attachments: [] })),
  )
  const result = await handleBooks(local('id=4321'))
  expect(result.status).toBe(200)
  expect(result.headers.get('cache-control')).toContain('s-maxage=300')
  expect(bookSchema.parse(await result.json())).toMatchObject({ image: null, files: [] })
})

it('reports rate limits and upstream failures without returning old books', async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 429, headers: { 'Retry-After': '20' } }))
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
  vi.stubGlobal('fetch', fetcher)
  const limited = await handleBooks(local('category=doctrine'))
  expect(limited.status).toBe(429)
  expect(limited.headers.get('retry-after')).toBe('20')
  const failed = await handleBooks(local('category=doctrine'))
  expect(failed.status).toBe(502)
  expect(failed.headers.get('cache-control')).toBe('no-store')
  expect(await failed.json()).toEqual({ error: 'sourceUnavailable' })
})
