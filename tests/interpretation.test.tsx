import { QueryClient } from '@tanstack/react-query'
import { afterEach, expect, it, vi } from 'vitest'
import { fetchInterpretation } from '../src/features/quran/interpretationApi'

afterEach(() => vi.unstubAllGlobals())

it('supplements a missing Ibn Kathir passage without fetching a chapter', async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ data: { key: '10:8', tafsirs: [] } }))
    .mockResolvedValueOnce(Response.json({ surah: 10, ayah: 8, text: '<p>بيان الآية</p><p>وتفسيرها</p>' }))
  vi.stubGlobal('fetch', fetcher)
  const client = new QueryClient()
  const signal = new AbortController().signal
  await expect(
    fetchInterpretation({ surah: 10, ayah: 8, ordinal: 1372, edition: 'Ibnkather' }, signal, client),
  ).resolves.toBe('بيان الآية وتفسيرها')
  expect(fetcher).toHaveBeenCalledTimes(2)
  expect(fetcher.mock.calls[0][0]).toContain('/ayahs/10:8?tafsirs=136')
  expect(fetcher.mock.calls[1][0]).toMatch(/ar-tafsir-ibn-kathir\/10\/8\.json$/)
})

it('rejects content when the provider returns a different ayah', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ data: { key: '1:2' } })),
  )
  const client = new QueryClient()
  await expect(
    fetchInterpretation(
      { surah: 1, ayah: 1, ordinal: 1, edition: 'sa3dy' },
      new AbortController().signal,
      client,
    ),
  ).rejects.toThrow('Unexpected ayah')
})
