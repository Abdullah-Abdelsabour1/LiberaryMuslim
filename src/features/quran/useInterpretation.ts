import { queryOptions, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { fetchInterpretation, type InterpretationAddress } from './interpretationApi'
import { readInterpretation, saveInterpretation } from './interpretationCache'
import { interpretationConfig as config } from './interpretationConfig'

function cacheKey({ surah, ayah, edition }: InterpretationAddress) {
  return [config.provider, edition, surah, ayah].join(':')
}

function options(address: InterpretationAddress, client: QueryClient) {
  const key = cacheKey(address)
  return queryOptions({
    queryKey: ['tafsir', key],
    staleTime: config.staleTime,
    gcTime: config.gcTime,
    networkMode: 'always',
    refetchOnReconnect: true,
    retry: false,
    queryFn: async ({ signal }) => {
      const text = await fetchInterpretation(address, signal, client)
      signal.throwIfAborted()
      saveInterpretation(key, text)
      return text
    },
  })
}

function subscribeOnline(listener: () => void) {
  window.addEventListener('online', listener)
  window.addEventListener('offline', listener)
  return () => {
    window.removeEventListener('online', listener)
    window.removeEventListener('offline', listener)
  }
}

export function useInterpretation(
  { surah, ayah, ordinal, edition }: InterpretationAddress,
  prefetchNext: boolean,
) {
  const client = useQueryClient()
  const online = useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  )
  const address = { surah, ayah, ordinal, edition }
  const key = cacheKey(address)
  const cached = useMemo(() => readInterpretation(key), [key])
  const query = useQuery({
    ...options(address, client),
    initialData: cached?.text,
    initialDataUpdatedAt: cached?.savedAt,
  })

  useEffect(() => {
    if (!prefetchNext || !online || !query.isSuccess || !query.data || config.provider === 'legacy') return
    const connection = (
      navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }
    ).connection
    if (connection?.saveData || connection?.effectiveType?.endsWith('2g')) return
    const next = { surah, ayah: ayah + 1, ordinal: ordinal + 1, edition }
    const stored = readInterpretation(cacheKey(next))
    if (stored && Date.now() - stored.savedAt < config.staleTime) return
    const timer = window.setTimeout(() => {
      void client.prefetchQuery(options(next, client))
    }, config.nextAyahDelay)
    return () => window.clearTimeout(timer)
  }, [ayah, client, edition, online, ordinal, prefetchNext, query.data, query.isSuccess, surah])

  return { query, offlineCopy: Boolean(query.data && (!online || query.isError)) }
}
