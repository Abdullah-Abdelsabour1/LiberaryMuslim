import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { z } from 'zod'
import {
  bookIdSchema,
  bookPageSchema,
  bookSchema,
  type Book,
  type BookCategory,
  type BookPage,
} from './bookCatalog'

export class BooksApiError extends Error {
  constructor(
    readonly status: number,
    readonly reason?: string,
  ) {
    super('Books API HTTP ' + status)
  }
}

async function loadBooks<T>(params: URLSearchParams, schema: z.ZodType<T>, signal: AbortSignal) {
  const response = await fetch('/api/books?' + params, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
  })
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new BooksApiError(response.status, 'apiUnavailable')
  }
  const data: unknown = await response.json()
  if (!response.ok) {
    const result = z.object({ error: z.string() }).safeParse(data)
    throw new BooksApiError(response.status, result.data?.error)
  }
  return schema.parse(data)
}

export function useBooks(category: BookCategory, query: string, page: number) {
  const q = query.trim()
  const [search, setSearch] = useState(q)
  useEffect(() => {
    if (q === search) return
    const timer = window.setTimeout(() => setSearch(q), 300)
    return () => window.clearTimeout(timer)
  }, [q, search])
  const settling = q !== search
  const result = useQuery({
    queryKey: ['books', category, search, page],
    enabled: !settling,
    retry: false,
    staleTime: 2 * 60_000,
    gcTime: 15 * 60_000,
    queryFn: ({ signal }) =>
      loadBooks(
        new URLSearchParams({ category, page: String(page), ...(search ? { q: search } : {}) }),
        bookPageSchema,
        signal,
      ),
  })
  return { ...result, settling }
}

export function useBookDetails(id: string, showPreview = false) {
  const cache = useQueryClient()
  return useQuery<Book>({
    queryKey: ['book-details', id],
    enabled: bookIdSchema.safeParse(id).success,
    staleTime: 2 * 60_000,
    gcTime: 15 * 60_000,
    retry: false,
    placeholderData: showPreview
      ? () =>
          cache
            .getQueriesData<BookPage>({ queryKey: ['books'] })
            .flatMap(([, result]) => result?.items ?? [])
            .find((book) => book.id === id)
      : undefined,
    queryFn: ({ signal }) => loadBooks(new URLSearchParams({ id }), bookSchema, signal),
  })
}
