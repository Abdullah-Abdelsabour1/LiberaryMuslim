import { useQuery, useMutation } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { getCategories, getItem, getList, type Filters } from '../api/hadith'
import { getSavedDay, localDay, update } from './storage'
const root = ['hadithshare'] as const
const staleTime = 3600000
export function useCategories() {
  return useQuery({
    queryKey: [...root, 'categories'],
    queryFn: ({ signal }) => getCategories(signal),
    staleTime: 86400000,
  })
}
export function useHadiths(filters: Filters) {
  return useQuery({
    queryKey: [...root, 'list', filters],
    queryFn: ({ signal }) => getList(filters, signal),
    enabled: !filters.q || filters.q.length >= 2,
    staleTime,
  })
}
export function useDetails(id: string) {
  return useQuery({
    queryKey: [...root, 'detail', id],
    queryFn: ({ signal }) => getItem(id, signal),
    enabled: !!id,
    staleTime,
  })
}
export function useRandom() {
  return useMutation({ mutationFn: () => getItem('random') })
}
export function useDaily() {
  const [day, setDay] = useState(localDay)
  useEffect(() => {
    const timer = setInterval(() => setDay(localDay()), 1000 * 30)
    return () => clearInterval(timer)
  }, [])
  return useQuery({
    queryKey: [...root, 'daily', day],
    queryFn: async ({ signal }) => {
      const saved = getSavedDay(day)
      if (saved) return saved
      const item = await getItem('daily', signal)
      if (day === localDay()) update((s) => ({ ...s, daily: { day, item } }))
      return item
    },
    staleTime: Infinity,
  })
}
