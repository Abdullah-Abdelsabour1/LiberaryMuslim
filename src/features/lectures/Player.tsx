import { useEffect, useRef, useState, type RefObject } from 'react'
import { saveProgress } from './library'
import type { Lecture } from './model'

export type Controls = { currentTime(): number | null; seek(seconds: number): void }
type YouTubePlayer = {
  destroy(): void
  getCurrentTime(): number
  getDuration(): number
  seekTo(seconds: number, allowSeekAhead: boolean): void
}
type YouTubeApi = {
  Player: new (
    mount: HTMLIFrameElement,
    options: {
      events: {
        onReady(event: { target: YouTubePlayer }): void
        onStateChange(event: { target: YouTubePlayer; data: number }): void
        onError(event: { target: YouTubePlayer; data: number }): void
      }
    },
  ) => YouTubePlayer
}
type YouTubeWindow = Window & { YT?: YouTubeApi; onYouTubeIframeAPIReady?: () => void }
let apiRequest: Promise<YouTubeApi> | undefined

function youtubeApi() {
  const browser = window as YouTubeWindow
  if (browser.YT?.Player) return Promise.resolve(browser.YT)
  if (apiRequest) return apiRequest
  apiRequest = new Promise<YouTubeApi>((resolve, reject) => {
    const previous = browser.onYouTubeIframeAPIReady
    const script = document.createElement('script')
    function clear() {
      window.clearTimeout(timer)
      script.onerror = null
      if (browser.onYouTubeIframeAPIReady === ready) browser.onYouTubeIframeAPIReady = previous
    }
    function fail() {
      clear()
      script.remove()
      reject(new Error('YouTube API unavailable'))
    }
    function ready() {
      const api = browser.YT
      if (!api?.Player) {
        fail()
        return
      }
      clear()
      resolve(api)
      previous?.()
    }
    browser.onYouTubeIframeAPIReady = ready
    script.src = 'https://www.youtube.com/iframe_api'
    script.async = true
    script.onerror = fail
    const timer = window.setTimeout(fail, 10000)
    document.head.append(script)
  }).catch((error: unknown) => {
    apiRequest = undefined
    throw error
  })
  return apiRequest
}

const playerErrors: Record<number, string> = {
  2: 'معرّف الفيديو غير صالح.',
  5: 'تعذّر تشغيل الفيديو في هذا المتصفح.',
  100: 'الفيديو محذوف أو خاص أو غير متاح.',
  101: 'لا يسمح المصدر بتضمين هذا الفيديو.',
  150: 'لا يسمح المصدر بتضمين هذا الفيديو.',
  153: 'لم يتلقّ YouTube تعريف الموقع المطلوب للتضمين.',
}

export default function Player({
  item,
  start,
  controls,
  autoplay,
  retry,
}: {
  item: Lecture
  start: number
  controls: RefObject<Controls | null>
  autoplay: boolean
  retry: () => void
}) {
  const container = useRef<HTMLDivElement>(null)
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)
  const { id, title, durationSeconds } = item

  useEffect(() => {
    let cancelled = false
    let playbackFailed = false
    let player: YouTubePlayer | undefined
    let interval: number | undefined
    let readyTimer: number | undefined
    let hasPlayed = false
    let clock: (() => number) | undefined
    let runtimeDuration: (() => number) | undefined
    let wrote = 0

    function checkpoint(force = false, ended = false) {
      if (!hasPlayed || !clock || (!force && Date.now() - wrote < 10000)) return
      const seconds = clock()
      const raw = runtimeDuration?.()
      const duration = raw && Number.isFinite(raw) && raw > 0 ? raw : durationSeconds
      if (!Number.isFinite(seconds)) return
      saveProgress(id, seconds, duration, ended || (duration !== null && seconds / duration >= 0.95))
      wrote = Date.now()
    }

    function fail(text: string) {
      if (cancelled) return
      playbackFailed = true
      window.clearTimeout(readyTimer)
      window.clearInterval(interval)
      checkpoint(true)
      controls.current = null
      setFailed(true)
      setMessage(text)
      if (player) {
        player.destroy()
        player = undefined
      }
    }

    function saveWhenHidden() {
      if (document.hidden) checkpoint(true)
    }
    function saveBeforeExit() {
      checkpoint(true)
    }
    document.addEventListener('visibilitychange', saveWhenHidden)
    window.addEventListener('pagehide', saveBeforeExit)

    const host = container.current
    if (host) {
      // Expose the native play control immediately. The SDK attaches to the same frame
      // for progress and notes, without replacing the target of the user's first tap.
      const frame = document.createElement('iframe')
      const params = new URLSearchParams({
        enablejsapi: '1',
        playsinline: '1',
        origin: window.location.origin,
        rel: '0',
        autoplay: autoplay ? '1' : '0',
      })
      if (start) params.set('start', String(Math.floor(start)))
      frame.id = 'lecture-video-' + id
      frame.title = 'مشغّل YouTube — ' + title
      frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'
      frame.allowFullscreen = true
      frame.referrerPolicy = 'strict-origin-when-cross-origin'
      frame.src = 'https://www.youtube.com/embed/' + id + '?' + params
      host.append(frame)
      function showConnectionIssue() {
        if (cancelled || playbackFailed) return
        setMessage('تعذّر الاتصال بأدوات المشغّل. يمكنك إعادة المحاولة أو فتح المحاضرة عند المصدر.')
      }
      readyTimer = window.setTimeout(showConnectionIssue, 15000)
      void youtubeApi()
        .then((api) => {
          if (cancelled || playbackFailed) return
          player = new api.Player(frame, {
            events: {
              onReady: ({ target }) => {
                if (cancelled || playbackFailed) return
                window.clearTimeout(readyTimer)
                clock = () => target.getCurrentTime()
                runtimeDuration = () => target.getDuration()
                controls.current = { currentTime: clock, seek: (seconds) => target.seekTo(seconds, true) }
                setMessage('')
              },
              onStateChange: ({ data }) => {
                if (cancelled || playbackFailed) return
                window.clearInterval(interval)
                if (data === 1) {
                  hasPlayed = true
                  checkpoint(true)
                  interval = window.setInterval(() => checkpoint(), 10000)
                } else if (data === 2 || data === 0) checkpoint(true, data === 0)
              },
              onError: ({ data }) => fail(playerErrors[data] ?? 'تعذّر تشغيل الفيديو داخل الموقع.'),
            },
          })
        })
        .catch(showConnectionIssue)
    }

    return () => {
      cancelled = true
      window.clearTimeout(readyTimer)
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', saveWhenHidden)
      window.removeEventListener('pagehide', saveBeforeExit)
      checkpoint(true)
      player?.destroy()
      host?.replaceChildren()
      controls.current = null
    }
  }, [id, title, durationSeconds, start, autoplay, controls])

  return (
    <div className="lecture-player">
      <div ref={container} className="lecture-player__stage" hidden={failed} />
      {message && (
        <div className="cluster">
          <p role="alert">{message}</p>
          <button type="button" className="btn btn--secondary" onClick={retry}>
            إعادة محاولة التشغيل
          </button>
        </div>
      )}
    </div>
  )
}
