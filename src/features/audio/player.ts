import { useRef, useState, useEffect, useEffectEvent, type RefObject } from 'react'
const rates = [1, 1.25, 1.5, 0.75]

function releaseAudio(element: HTMLAudioElement | null) {
  if (element?.hasAttribute('src')) {
    element.pause()
    element.removeAttribute('src')
    element.load()
  }
  if (navigator.mediaSession) navigator.mediaSession.metadata = null
}

export function time(t: number) {
  if (!Number.isFinite(t) || t < 0) t = 0
  const h = Math.floor(t / 3600),
    m = Math.floor((t % 3600) / 60),
    s = Math.floor(t % 60)
  return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(s).padStart(2, '0')
}
export function usePlayer() {
  const audio = useRef<HTMLAudioElement>(null)
  const [meta, setMeta] = useState<{ title: string; sub: string }>()
  const [playing, setPlaying] = useState(false),
    [loading, setLoading] = useState(false),
    [failed, setFailed] = useState(false)
  const [duration, setDuration] = useState(0),
    [position, setPosition] = useState(0),
    [muted, setMuted] = useState(false),
    [rate, setRate] = useState(1)
  useEffect(() => {
    const element = audio.current
    return () => releaseAudio(element)
  }, [])
  function stop() {
    releaseAudio(audio.current)
    setMeta(undefined)
    setPlaying(false)
    setLoading(false)
    setFailed(false)
    setPosition(0)
    setDuration(0)
  }
  function resume(element: HTMLAudioElement) {
    const source = element.src
    void element.play().catch((error: unknown) => {
      if (element.src !== source || (error instanceof DOMException && error.name === 'AbortError')) return
      setPlaying(false)
      setLoading(false)
      setFailed(true)
    })
  }
  function start(url: string, title: string, artist: string, album: string) {
    const a = audio.current
    if (!a) return
    setMeta({ title, sub: artist + ' — ' + album })
    setFailed(false)
    setPlaying(false)
    setLoading(true)
    setPosition(0)
    setDuration(0)
    a.defaultPlaybackRate = rate
    a.src = url
    a.playbackRate = rate
    resume(a)
    if (navigator.mediaSession && window.MediaMetadata)
      navigator.mediaSession.metadata = new MediaMetadata({ title, artist, album: 'القرآن الكريم' })
  }
  function speed() {
    const a = audio.current
    if (a) {
      const next = rates[(rates.indexOf(rate) + 1) % rates.length]
      a.defaultPlaybackRate = a.playbackRate = next
      setRate(next)
    }
  }
  function mute() {
    if (audio.current) {
      audio.current.muted = !muted
      setMuted(!muted)
    }
  }
  function toggle() {
    const a = audio.current
    if (a?.hasAttribute('src')) {
      if (a.paused) resume(a)
      else a.pause()
    }
  }
  return {
    audio,
    meta,
    start,
    stop,
    loading,
    setLoading,
    playing,
    setPlaying,
    failed,
    setFailed,
    muted,
    mute,
    speed,
    rate,
    toggle,
    position,
    setPosition,
    duration,
    setDuration,
    pct: duration ? (position / duration) * 100 : 0,
  }
}
export function useSession(go: (step: number) => void, audio: RefObject<HTMLAudioElement | null>) {
  const move = useEffectEvent(go)
  useEffect(() => {
    const session = navigator.mediaSession
    if (!session) return
    const actions = {
      play: () => {
        const element = audio.current
        if (element?.hasAttribute('src')) void element.play().catch(() => {})
      },
      pause: () => audio.current?.pause(),
      previoustrack: () => move(-1),
      nexttrack: () => move(1),
    }
    const keys = Object.keys(actions) as (keyof typeof actions)[]
    for (const k of keys) {
      try {
        session.setActionHandler(k, actions[k])
      } catch {
        continue
      }
    }
    return () => {
      for (const k of keys) {
        try {
          session.setActionHandler(k, null)
        } catch {
          continue
        }
      }
    }
  }, [audio])
}
