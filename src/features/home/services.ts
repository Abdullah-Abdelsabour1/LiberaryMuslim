import { useQuery } from '@tanstack/react-query'
import { useState, useRef, useEffect } from 'react'
import { z } from 'zod'
import type Hls from 'hls.js'
import { resourceKey, request, quran } from '@/shared/api'
import { load, save } from '@/shared/storage'
import { toast } from '@/shared/ui'
const verse = z.object({
  text: z.string(),
  tafsir: z.string(),
  sid: z.number(),
  sn: z.string(),
  n: z.number(),
})
const cache = z.record(z.string(), verse)
const editions = z.object({
  data: z.tuple([
    z.object({
      text: z.string(),
      numberInSurah: z.number(),
      surah: z.object({ name: z.string(), number: z.number() }),
    }),
    z.object({ text: z.string() }),
  ]),
})
export function useVerse(ref: string, enabled: boolean) {
  const url = quran + '/ayah/' + ref + '/editions/quran-uthmani,ar.muyassar'
  return useQuery({
    queryKey: resourceKey(url),
    enabled,
    staleTime: Infinity,
    queryFn: async ({ signal }) => {
      const key = 'daily-verse-cache-v1'
      const saved = load(key, cache, {})
      if (saved[ref]) return saved[ref]
      const {
        data: [a, t],
      } = await request(url, editions, signal)
      const value = {
        text: a.text,
        tafsir: t.text,
        sn: a.surah.name,
        sid: a.surah.number,
        n: a.numberInSurah,
      }
      save(key, { ...load(key, cache, {}), [ref]: value })
      return value
    },
  })
}
export function useSection() {
  const [active, set] = useState('')
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) set(entry.target.id)
      },
      { rootMargin: '-35% 0px -55% 0px' },
    )
    for (const name of ['verse', 'challenge', 'quiz', 'habits', 'progress', 'shortcuts']) {
      const el = document.getElementById(name)
      if (el) io.observe(el)
    }
    return () => io.disconnect()
  }, [])
  return active
}
export function useLive() {
  const video = useRef<HTMLVideoElement>(null),
    stream = useRef<Hls | null>(null),
    token = useRef(0)
  const [channel, set] = useState('')
  useEffect(
    () => () => {
      stream.current?.destroy()
    },
    [],
  )
  async function play(url: string) {
    const el = video.current
    if (!el) return
    const id = ++token.current
    set(url)
    stream.current?.destroy()
    const HLS = await import('hls.js').then((m) => m.default).catch(() => null)
    if (id !== token.current || !video.current) return
    const start = () => void el.play().catch(() => {})
    if (HLS?.isSupported()) {
      const hls = (stream.current = new HLS())
      hls.on(HLS.Events.MANIFEST_PARSED, start)
      hls.on(HLS.Events.ERROR, (_, data) => {
        if (data.fatal) toast('تعذّر تشغيل البث حالياً', true)
      })
      hls.loadSource(url)
      hls.attachMedia(el)
    } else if (el.canPlayType('application/vnd.apple.mpegurl')) {
      el.src = url
      start()
    } else toast('المتصفح الحالي لا يدعم تشغيل البث', true)
  }
  return { video, channel, play }
}
