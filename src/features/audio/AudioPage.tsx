import { PageHead } from '@/shared/PageHead'
import { z } from 'zod'
import { useResource } from '@/shared/api'
import { useState, useMemo } from 'react'
import { audioApi } from '@/shared/api'
import { variable } from '@/shared/ui'
import { usePlayer, useSession, time } from './player'
const portraits = [
  'ياسرالدوسرس',
  'وديع اليمني',
  'هزاع البلوشي',
  'ناصر القطامي',
  'منصور السالمي',
  'ماهر المعيقلي',
  'فارس عابد',
  'عبدالباسط عبد الصمد',
  'عبد الله كامل',
  'خالد الجليل',
  'المنشاوي',
  'العفاسي',
  'السديسي',
  'الحصري',
  'البنا',
  'اسلام صبحي',
]

const item = z.object({ id: z.coerce.number(), name: z.string() })
const catalog = z.object({ reciters: z.array(item) })
const details = z.object({
  reciters: z.array(
    z.object({ moshaf: z.array(item.extend({ server: z.string(), surah_list: z.string() })) }),
  ),
})
const chaptersSchema = z.object({ suwar: z.array(item) })
export default function AudioPage() {
  const [reader, setReader] = useState(''),
    [version, setVersion] = useState<string | null>(null),
    [track, setTrack] = useState('')
  const readers = useResource(audioApi + '/reciters?language=ar', catalog)
  const narrations = useResource(audioApi + '/reciters?language=ar&reciter=' + reader, details, !!reader)
  const versions = narrations.data?.reciters[0]?.moshaf ?? []
  const versionId = version ?? (versions.length === 1 ? String(versions[0].id) : '')
  const current = versions.find((v) => String(v.id) === versionId)
  const chapters = useResource(audioApi + '/suwar', chaptersSchema, !!current)
  const tracks = useMemo(() => {
    if (!current || !chapters.data) return []
    const lookup = new Map(chapters.data.suwar.map((s) => [String(s.id), s.name]))
    return current.surah_list
      .split(',')
      .filter((id) => lookup.has(id))
      .map((id) => ({ id: current.server + id.padStart(3, '0') + '.mp3', name: lookup.get(id) ?? '' }))
  }, [current, chapters.data])
  const index = tracks.findIndex((t) => t.id === track)
  const {
    audio,
    meta,
    start,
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
    pct,
  } = usePlayer()
  function play(url: string) {
    setTrack(url)
    const item = tracks.find((t) => t.id === url)
    if (!item || !current) return
    const artist = readers.data?.reciters.find((r) => String(r.id) === reader)?.name ?? ''
    start(url, 'سورة ' + item.name.replace(/^سورة\s*/, ''), artist, current.name)
  }
  function go(step: number) {
    const t = tracks[index + step]
    if (t) play(t.id)
  }
  useSession(go, audio)
  const error = readers.isError
    ? 'تعذّر تحميل قائمة القراء. تحقق من اتصالك بالإنترنت ثم أعد تحميل الصفحة.'
    : narrations.isError
      ? 'تعذّر تحميل الروايات المتاحة لهذا القارئ. حاول مرة أخرى.'
      : chapters.isError
        ? 'تعذّر تحميل قائمة السور. حاول مرة أخرى.'
        : failed
          ? 'تعذّر تشغيل هذه السورة. جرّب سورة أو رواية أخرى.'
          : ''
  return (
    <main id="main">
      <PageHead
        label="الاستماع"
        title="رحلة طيبة في رحاب القرآن الكريم"
        description="اختر القارئ والرواية والسورة، ثم اضغط تشغيل."
        parent={{ href: '/quran', label: 'القرآن الكريم' }}
      />
      <section className="section section--tight container container--narrow" aria-label="مشغل القرآن الكريم">
        <div className="player-shell card">
          <div className="player-pickers">
            <div className="field">
              <label className="label" htmlFor="choose__reciters">
                القارئ
              </label>
              <select
                className="select"
                id="choose__reciters"
                value={reader}
                onChange={(e) => {
                  setReader(e.target.value)
                  setVersion(null)
                  setTrack('')
                }}
                disabled={false}
              >
                <option value="">
                  {readers.isError
                    ? 'تعذّر تحميل القراء'
                    : readers.isPending
                      ? 'جارٍ تحميل القراء…'
                      : 'اختر القارئ'}
                </option>
                {readers.data?.reciters.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="label" htmlFor="choose__moshaf">
                الرواية
              </label>
              <select
                className="select"
                id="choose__moshaf"
                value={versionId}
                onChange={(e) => {
                  setVersion(e.target.value)
                  setTrack('')
                }}
                disabled={!versions.length}
              >
                <option value="">{'اختر الرواية'}</option>
                {versions.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="label" htmlFor="choose__Surah">
                السورة
              </label>
              <select
                className="select"
                id="choose__Surah"
                value={track}
                onChange={(e) => {
                  play(e.target.value)
                }}
                disabled={!tracks.length}
              >
                <option value="">{'اختر السورة'}</option>
                {tracks.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="player-status" id="playerStatus" role="alert" aria-live="assertive">
            {error && (
              <div className="alert alert--error">
                <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}
          </div>
          <div
            id="player"
            aria-label="أدوات التحكم في التشغيل"
            className={'player' + (loading ? ' is-loading' : '') + (playing ? ' is-playing' : '')}
          >
            <div className="player__now">
              <span className="star-badge player__badge" aria-hidden="true">
                <i className="fa-solid fa-headphones"></i>
              </span>
              <div>
                <p className="player__title" id="npTitle">
                  {meta?.title ?? 'اختر القارئ والسورة لبدء الاستماع'}
                </p>
                <p className="player__sub" id="npSub">
                  {meta?.sub ?? 'لم يتم اختيار سورة بعد'}
                </p>
              </div>
            </div>
            <div className="player__seek">
              <span className="player__time num" id="tCur">
                {time(position)}
              </span>
              <input
                type="range"
                id="seek"
                min="0"
                max="100"
                step="0.1"
                aria-label="موضع التشغيل"
                disabled={!meta}
                value={pct}
                style={variable('p', pct + '%')}
                onChange={(e) => {
                  if (audio.current && duration)
                    audio.current.currentTime = (Number(e.target.value) * duration) / 100
                }}
                aria-valuetext={time(position) + ' من ' + time(duration)}
              />
              <span className="player__time num" id="tDur">
                {time(duration)}
              </span>
            </div>
            <div className="player__controls">
              <button
                type="button"
                className="icon-btn"
                id="btnSpeed"
                title="سرعة التشغيل"
                onClick={() => speed()}
                disabled={!meta}
                aria-label={'سرعة التشغيل: ' + rate + ' ضعف'}
              >
                <span className="num">{rate + '×'}</span>
              </button>
              <button
                type="button"
                className="icon-btn"
                id="btnPrev"
                aria-label="السورة السابقة"
                title="السورة السابقة"
                onClick={() => go(-1)}
                disabled={index <= 0}
              >
                <i className="fa-solid fa-forward-step" aria-hidden="true"></i>
              </button>
              <button
                type="button"
                className="btn btn--icon player__play"
                id="btnPlay"
                onClick={() => toggle()}
                disabled={!meta}
                aria-label={playing ? 'إيقاف مؤقت' : 'تشغيل'}
              >
                <i aria-hidden="true" className={playing ? 'fa-solid fa-pause' : 'fa-solid fa-play'}></i>
              </button>
              <button
                type="button"
                className="icon-btn"
                id="btnNext"
                aria-label="السورة التالية"
                title="السورة التالية"
                onClick={() => go(1)}
                disabled={index < 0 || index >= tracks.length - 1}
              >
                <i className="fa-solid fa-backward-step" aria-hidden="true"></i>
              </button>
              <button
                type="button"
                className="icon-btn"
                id="btnMute"
                title="كتم الصوت"
                onClick={() => mute()}
                disabled={!meta}
                aria-label={muted ? 'إلغاء كتم الصوت' : 'كتم الصوت'}
              >
                <i
                  aria-hidden="true"
                  className={muted ? 'fa-solid fa-volume-xmark' : 'fa-solid fa-volume-high'}
                ></i>
              </button>
            </div>
            <audio
              id="audioPlayer"
              preload="none"
              hidden={true}
              ref={audio}
              onLoadStart={() => setLoading(true)}
              onCanPlay={() => setLoading(false)}
              onPlaying={() => {
                setPlaying(true)
                setLoading(false)
              }}
              onPause={() => setPlaying(false)}
              onEnded={() => setPlaying(false)}
              onTimeUpdate={(e) => setPosition(e.currentTarget.currentTime)}
              onDurationChange={(e) => setDuration(e.currentTarget.duration || 0)}
              onError={() => {
                setLoading(false)
                setFailed(true)
              }}
              onLoadedData={() => setFailed(false)}
            >
              المتصفح الحالي لا يدعم تشغيل الصوت.
            </audio>
          </div>
        </div>
      </section>
      <section className="section container reciters" aria-labelledby="reciters-title">
        <div className="section-head">
          <div>
            <span className="eyebrow">القراء</span>
            <h2 id="reciters-title">أشهر القراء</h2>
          </div>
        </div>
        <div className="reciter-grid" id="reciterGrid">
          {portraits.map((n) => (
            <article className="reciter__card card" key={n}>
              <div className="image">
                <img
                  src={'/reciter_images/' + n + '.jpg'}
                  alt=""
                  width="200"
                  height="200"
                  loading="lazy"
                  decoding="async"
                />
              </div>
              <p className="reciter__name">{n}</p>
            </article>
          ))}
        </div>
      </section>
    </main>
  )
}
