import { useEffect, useMemo, useRef, useState } from 'react'
import { z } from 'zod'
import { PageHead } from '@/shared/PageHead'
import { audioApi, useResource } from '@/shared/api'
import { fmt, normalize, Search, variable } from '@/shared/ui'
import { time, usePlayer, useSession } from './player'
import { ReciterPortrait } from './ReciterPortrait'
import './audio-page.css'

const featuredReaders = [123, 51, 102, 112, 118, 253]
const readersPerBatch = 24

function readerKey(name: string) {
  return normalize(name).replaceAll(' ', '')
}

const item = z.object({ id: z.coerce.number(), name: z.string() })
const catalog = z.object({ reciters: z.array(item) })
const details = z.object({
  reciters: z.array(
    z.object({ moshaf: z.array(item.extend({ server: z.string(), surah_list: z.string() })) }),
  ),
})
const chaptersSchema = z.object({ suwar: z.array(item) })
type Track = { id: number; url: string; name: string }

function LoadError({ children, retry }: { children: string; retry: () => void }) {
  return (
    <div className="alert alert--error audio-error" role="alert">
      <span>{children}</span>
      <button className="btn btn--sm btn--secondary" type="button" onClick={retry}>
        إعادة المحاولة
      </button>
    </div>
  )
}

export default function AudioPage() {
  const [reader, setReader] = useState('')
  const [version, setVersion] = useState('')
  const [readerSearch, setReaderSearch] = useState('')
  const [surahSearch, setSurahSearch] = useState('')
  const [choosingReader, setChoosingReader] = useState(false)
  const [readerLimit, setReaderLimit] = useState(readersPerBatch)
  const [hasPlayed, setHasPlayed] = useState(false)
  const [queue, setQueue] = useState<{
    tracks: Track[]
    index: number
    artist: string
    narration: string
    readerId: number
  }>()
  const chooseButton = useRef<HTMLButtonElement>(null)
  const surahScroll = useRef<HTMLDivElement>(null)
  const activeTrackButton = useRef<HTMLButtonElement>(null)

  const readers = useResource(audioApi + '/reciters?language=ar', catalog)
  const narrations = useResource(audioApi + '/reciters?language=ar&reciter=' + reader, details, !!reader)
  const versions = narrations.data?.reciters[0]?.moshaf ?? []
  const versionId = version || (versions.length === 1 ? String(versions[0].id) : '')
  const current = versions.find((v) => String(v.id) === versionId)
  const chapters = useResource(audioApi + '/suwar', chaptersSchema, !!current)
  const tracks = useMemo(() => {
    if (!current || !chapters.data) return []
    const lookup = new Map(chapters.data.suwar.map((s) => [String(s.id), s.name]))
    return current.surah_list
      .split(',')
      .map((id) => id.trim())
      .filter((id) => lookup.has(id))
      .map((id) => ({
        id: Number(id),
        url: current.server + id.padStart(3, '0') + '.mp3',
        name: lookup.get(id) ?? '',
      }))
  }, [current, chapters.data])

  const reciters = readers.data?.reciters ?? []
  const artist = reciters.find((reciter) => String(reciter.id) === reader)?.name ?? ''
  const popular = featuredReaders
    .map((id) => reciters.find((candidate) => candidate.id === id))
    .filter((reciter) => reciter !== undefined)
  const visibleReaders = reciters.filter((reciter) =>
    readerKey(reciter.name).includes(readerKey(readerSearch)),
  )
  const displayedReaders = choosingReader
    ? visibleReaders.slice(0, readerLimit)
    : popular.length
      ? popular
      : reciters.slice(0, 6)
  const surahQuery = normalize(surahSearch).replace(/^سوره\s+/, '')
  const visibleTracks = tracks.filter(
    (track) =>
      normalize(track.name).includes(surahQuery) ||
      String(track.id) === surahQuery ||
      fmt(track.id) === surahQuery,
  )

  const player = usePlayer()
  const activeTrack = queue?.tracks[queue.index]
  const playLabel = player.playing ? 'إيقاف مؤقت' : 'تشغيل'
  const playIcon = player.playing ? 'fa-pause' : 'fa-play'

  useEffect(() => {
    const list = surahScroll.current
    const button = activeTrackButton.current
    if (!list || !button) return
    const viewport = list.getBoundingClientRect()
    const row = button.getBoundingClientRect()
    if (row.top < viewport.top) list.scrollTop -= viewport.top - row.top
    else if (row.bottom > viewport.bottom) list.scrollTop += row.bottom - viewport.bottom
  }, [activeTrack?.url])

  function clearSelectionPlayback() {
    player.stop()
    setQueue(undefined)
    setHasPlayed(false)
    setSurahSearch('')
  }

  function pickReader(id: number) {
    const next = String(id)
    if (next !== reader) {
      clearSelectionPlayback()
      setReader(next)
      setVersion('')
    }
    setReaderSearch('')
    setChoosingReader(false)
  }

  function startPlayback(selection: NonNullable<typeof queue>) {
    const track = selection.tracks[selection.index]
    if (!track) return
    setQueue(selection)
    player.start(
      track.url,
      'سورة ' + track.name.replace(/^سورة\s*/, ''),
      selection.artist,
      selection.narration,
    )
  }

  function playTrack(track: Track, index: number) {
    if (!current) return
    if (track.url === activeTrack?.url && !player.failed) {
      player.toggle()
      return
    }
    startPlayback({ tracks, index, artist, narration: current.name, readerId: Number(reader) })
  }

  function go(step: number) {
    if (queue) startPlayback({ ...queue, index: queue.index + step })
  }

  function togglePlayback() {
    if (player.failed && queue) startPlayback(queue)
    else player.toggle()
  }

  useSession(go, player.audio)

  return (
    <main id="main" className="audio-page">
      <PageHead
        label="الاستماع"
        title="الاستماع إلى القرآن الكريم"
        description="اختر قارئك، وابحث عن السورة التي تريد الاستماع إليها."
        parent={{ href: '/quran', label: 'القرآن الكريم' }}
      />
      <div className="section section--tight container audio-workspace">
        <section className="audio-readers" aria-labelledby="audio-readers-title">
          <div className="audio-heading">
            <h2 id="audio-readers-title">{choosingReader ? 'جميع القرّاء' : 'القرّاء'}</h2>
            {reciters.length > 0 && (
              <button
                ref={chooseButton}
                className="btn btn--secondary btn--sm"
                type="button"
                aria-expanded={choosingReader}
                aria-controls="audio-reciter-picker"
                onClick={() => setChoosingReader(!choosingReader)}
              >
                <i className="fa-solid fa-magnifying-glass" aria-hidden="true" />
                {choosingReader ? 'إغلاق دليل القرّاء' : artist ? 'تغيير القارئ' : 'اختيار قارئ'}
              </button>
            )}
          </div>
          {readers.isError ? (
            <LoadError retry={() => void readers.refetch()}>تعذّر تحميل قائمة القراء.</LoadError>
          ) : readers.isPending ? (
            <p className="text-muted" role="status">
              جارٍ تحميل القراء…
            </p>
          ) : !reciters.length ? (
            <p className="text-muted" role="status">
              لا يوجد قراء متاحون حاليًا.
            </p>
          ) : null}
          <div id="audio-reciter-picker">
            {choosingReader && (
              <Search
                label="ابحث باسم القارئ"
                value={readerSearch}
                change={(value) => {
                  setReaderSearch(value)
                  setReaderLimit(readersPerBatch)
                }}
              />
            )}
            {choosingReader && !visibleReaders.length && (
              <p className="text-muted" role="status">
                لا يوجد قارئ يطابق البحث.
              </p>
            )}
            {!!displayedReaders.length && (
              <ul className={'audio-portraits' + (choosingReader ? ' audio-portraits--catalog' : '')}>
                {displayedReaders.map((reciter) => (
                  <li key={reciter.id}>
                    <button
                      type="button"
                      className="audio-reciter-card"
                      aria-pressed={String(reciter.id) === reader}
                      onClick={() => {
                        pickReader(reciter.id)
                        if (choosingReader) chooseButton.current?.focus()
                      }}
                    >
                      <ReciterPortrait id={reciter.id} name={reciter.name} />
                      <span className="audio-reciter-name">{reciter.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {choosingReader && visibleReaders.length > readerLimit && (
              <button
                type="button"
                className="btn btn--secondary audio-more-readers"
                onClick={() => setReaderLimit(readerLimit + readersPerBatch)}
              >
                عرض المزيد من القرّاء
              </button>
            )}
          </div>
          {!!reader && (
            <section className="audio-selection" aria-labelledby="audio-narration-title">
              <div className="audio-narration-header">
                <h3 id="audio-narration-title">الرواية</h3>
                <div className="audio-selected-reader">
                  <ReciterPortrait key={reader} id={Number(reader)} name={artist} />
                  <strong>{artist}</strong>
                </div>
              </div>
              {narrations.isError ? (
                <LoadError retry={() => void narrations.refetch()}>تعذّر تحميل روايات هذا القارئ.</LoadError>
              ) : narrations.isPending ? (
                <p className="text-muted" role="status">
                  جارٍ تحميل الروايات…
                </p>
              ) : versions.length > 1 ? (
                <fieldset className="audio-narration-options">
                  <legend className="sr-only">اختر الرواية</legend>
                  {versions.map((entry) => {
                    const selected = String(entry.id) === versionId
                    return (
                      <label className="audio-narration-option" key={entry.id}>
                        <input
                          type="radio"
                          name="audio-narration"
                          checked={selected}
                          onChange={() => {
                            clearSelectionPlayback()
                            setVersion(String(entry.id))
                          }}
                        />
                        <span>{entry.name}</span>
                        {selected && (
                          <span className="audio-narration-status" aria-hidden="true">
                            مختارة
                          </span>
                        )}
                      </label>
                    )
                  })}
                </fieldset>
              ) : (
                <p className="audio-narration-summary" role="status">
                  {current ? (
                    <>
                      <i className="fa-solid fa-circle-check" aria-hidden="true" />
                      <span>
                        <span className="sr-only">الرواية المختارة </span>
                        {current.name}
                      </span>
                      <span className="audio-narration-status" aria-hidden="true">
                        مختارة
                      </span>
                    </>
                  ) : (
                    'لا توجد روايات متاحة لهذا القارئ.'
                  )}
                </p>
              )}
            </section>
          )}
        </section>
        <section id="player" aria-labelledby="audio-now-title" className="player audio-main-player">
          <div className="player__now">
            <ReciterPortrait key={queue?.readerId} id={queue?.readerId} name={queue?.artist} />
            <div>
              <h2 id="audio-now-title">مشغّل التلاوة</h2>
              <p className="player__title" aria-live="polite">
                {player.meta?.title ?? 'جاهز للاستماع'}
              </p>
              <p className="player__sub">{player.meta?.sub ?? 'اختر قارئًا ثم اضغط على السورة لتشغيلها.'}</p>
            </div>
          </div>
          <div className="player__seek">
            <span className="player__time num">{time(player.position)}</span>
            <input
              type="range"
              min="0"
              max="100"
              step="0.1"
              aria-label="موضع التشغيل"
              aria-valuetext={time(player.position) + ' من ' + time(player.duration)}
              disabled={!player.duration}
              value={player.pct}
              style={variable('p', player.pct + '%')}
              onChange={(event) => {
                if (player.audio.current && player.duration)
                  player.audio.current.currentTime = (Number(event.target.value) * player.duration) / 100
              }}
            />
            <span className="player__time num">{time(player.duration)}</span>
          </div>
          <div className="player__controls">
            <button
              type="button"
              className="icon-btn"
              onClick={player.speed}
              disabled={!player.meta}
              title="سرعة التشغيل"
              aria-label={'سرعة التشغيل: ' + player.rate + ' ضعف'}
            >
              <span className="num">{player.rate + '×'}</span>
            </button>
            <button
              type="button"
              className="icon-btn"
              aria-label="السورة السابقة"
              onClick={() => go(-1)}
              disabled={!queue || queue.index === 0}
            >
              <i className="fa-solid fa-forward-step" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="btn btn--icon player__play"
              onClick={togglePlayback}
              disabled={!player.meta}
              aria-label={playLabel}
            >
              <i className={'fa-solid ' + playIcon} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="icon-btn"
              aria-label="السورة التالية"
              onClick={() => go(1)}
              disabled={!queue || queue.index >= queue.tracks.length - 1}
            >
              <i className="fa-solid fa-backward-step" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={player.mute}
              disabled={!player.meta}
              aria-label={player.muted ? 'إلغاء كتم الصوت' : 'كتم الصوت'}
            >
              <i
                className={'fa-solid ' + (player.muted ? 'fa-volume-xmark' : 'fa-volume-high')}
                aria-hidden="true"
              />
            </button>
          </div>
          {player.loading && (
            <p className="player__sub audio-player-status" role="status">
              جارٍ تحميل التلاوة…
            </p>
          )}
          {player.failed && (
            <LoadError retry={togglePlayback}>
              تعذّر تشغيل التلاوة. تحقق من الاتصال أو اختر سورة أخرى.
            </LoadError>
          )}
          <audio
            id="audioPlayer"
            preload="none"
            hidden
            ref={player.audio}
            onCanPlay={() => player.setLoading(false)}
            onWaiting={(event) => {
              if (event.currentTarget.hasAttribute('src')) player.setLoading(true)
            }}
            onPlaying={(event) => {
              if (!event.currentTarget.hasAttribute('src')) return
              setHasPlayed(true)
              player.setPlaying(true)
              player.setLoading(false)
              player.setFailed(false)
            }}
            onPause={() => {
              player.setPlaying(false)
              player.setLoading(false)
            }}
            onEnded={() => {
              player.setPlaying(false)
              player.setLoading(false)
            }}
            onTimeUpdate={(event) => player.setPosition(event.currentTarget.currentTime)}
            onDurationChange={(event) => {
              const duration = event.currentTarget.duration
              player.setDuration(Number.isFinite(duration) ? duration : 0)
            }}
            onError={(event) => {
              if (!event.currentTarget.hasAttribute('src')) return
              player.setPlaying(false)
              player.setLoading(false)
              player.setFailed(true)
            }}
          />
        </section>
        <section className="card audio-suwar" aria-labelledby="audio-suwar-title">
          <div className="audio-heading">
            <h2 id="audio-suwar-title">السور المتاحة</h2>
            {!!tracks.length && <span className="text-muted">{fmt(tracks.length)} سورة</span>}
          </div>
          {!current ? (
            <p className="text-muted">
              {artist ? 'اختر رواية لعرض السور المتاحة.' : 'اختر قارئًا لعرض السور المتاحة.'}
            </p>
          ) : chapters.isError ? (
            <LoadError retry={() => void chapters.refetch()}>تعذّر تحميل قائمة السور.</LoadError>
          ) : chapters.isPending ? (
            <p className="text-muted" role="status">
              جارٍ تحميل السور…
            </p>
          ) : !tracks.length ? (
            <p className="text-muted">لا توجد سور متاحة لهذه الرواية.</p>
          ) : (
            <>
              <Search
                label="ابحث باسم السورة أو رقمها"
                value={surahSearch}
                change={(value) => {
                  setSurahSearch(value)
                  if (surahScroll.current) surahScroll.current.scrollTop = 0
                }}
              />
              {visibleTracks.length ? (
                <div
                  className="audio-track-scroll"
                  ref={surahScroll}
                  role="region"
                  aria-label="قائمة أسماء السور"
                  tabIndex={0}
                >
                  <ul className="audio-track-list">
                    {visibleTracks.map((track) => {
                      const active = activeTrack?.url === track.url
                      return (
                        <li key={track.id}>
                          <button
                            className="audio-track"
                            ref={active ? activeTrackButton : undefined}
                            type="button"
                            aria-current={active || undefined}
                            aria-label={
                              (active && player.playing ? 'إيقاف مؤقت لسورة ' : 'تشغيل سورة ') + track.name
                            }
                            onClick={() => playTrack(track, tracks.indexOf(track))}
                          >
                            <span className="audio-track-number num">{fmt(track.id)}</span>
                            <span className="audio-track-name">{track.name}</span>
                            <i className={'fa-solid ' + (active ? playIcon : 'fa-play')} aria-hidden="true" />
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              ) : (
                <p className="text-muted" role="status">
                  لا توجد سورة تطابق البحث.
                </p>
              )}
            </>
          )}
        </section>
      </div>
      {hasPlayed && player.meta && (
        <aside className="audio-mini" aria-label="المشغّل المصغّر">
          <div className="audio-mini-text">
            <p>{player.meta.title}</p>
            <p>{player.failed ? 'تعذّر تشغيل التلاوة' : player.loading ? 'جارٍ التحميل…' : queue?.artist}</p>
          </div>
          <button
            type="button"
            className="btn btn--icon"
            onClick={togglePlayback}
            aria-label={player.failed ? 'إعادة تشغيل التلاوة' : playLabel}
          >
            <i className={'fa-solid ' + playIcon} aria-hidden="true" />
          </button>
          <div className="audio-mini-progress" style={variable('p', player.pct + '%')} aria-hidden="true" />
        </aside>
      )}
    </main>
  )
}
