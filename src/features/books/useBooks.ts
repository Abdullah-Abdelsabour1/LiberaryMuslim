import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { z } from 'zod'
import { bookIdSchema, bookPageSchema, bookSchema, type BookCategory } from './bookCatalog'
import { request } from '@/shared/api'

export class BooksApiError extends Error {
  constructor(readonly status: number) {
    super('Books API HTTP ' + status)
  }
}

async function loadBooks<T>(params: URLSearchParams, schema: z.ZodType<T>, signal: AbortSignal) {
  try {
    return await request(
      '/api/books?' + params,
      schema,
      AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
    )
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('HTTP ')) {
      throw new BooksApiError(Number(error.message.slice(5)))
    }
    throw error
  }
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
      loadBooks(new URLSearchParams({ category, q: search, page: String(page) }), bookPageSchema, signal),
  })
  return { ...result, settling }
}

export function useBookDetails(id: string) {
  return useQuery({
    queryKey: ['book-details', id],
    enabled: bookIdSchema.safeParse(id).success,
    staleTime: 2 * 60_000,
    gcTime: 15 * 60_000,
    retry: false,
    queryFn: ({ signal }) => loadBooks(new URLSearchParams({ id }), bookSchema, signal),
  })
}
