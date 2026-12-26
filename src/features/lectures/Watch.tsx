import { lazy, Suspense, useMemo, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { archivedLectures, legacyById } from './catalog'
import { isVideoLecture, savedVideo, useLecture, useVideoLibrary } from './data'
import { useLectureLibrary } from './library'
import { base, CatalogState, LectureTile, LibraryPage, SaveActions, VideoPoster } from './LibraryUI'
import { durationLabel, watchPath, type Lecture } from './model'
import type { Controls } from './Player'

const Player = lazy(() => import('./Player'))
const Notes = lazy(() => import('./Notes'))

function WatchContent({ item, resumeImmediately }: { item: Lecture; resumeImmediately: boolean }) {
  const { library } = useLectureLibrary()
  const progress = library.progress[item.id]
  const resume =
    progress && !progress.complete && (!item.durationSeconds || progress.seconds < item.durationSeconds - 2)
      ? progress.seconds
      : 0
  const [active, setActive] = useState(resumeImmediately && resume > 0)
  const [start] = useState(resume)
  const [notes, setNotes] = useState(false)
  const [share, setShare] = useState('')
  const controls = useRef<Controls>(null)
  const { videos } = useVideoLibrary()
  const related = videos
    .filter((entry) => entry.id !== item.id && entry.categories.some((key) => item.categories.includes(key)))
    .slice(0, 4)
  const canPlay = item.availability !== 'unavailable'

  return (
    <LibraryPage title={item.title}>
      <div className="lecture-watch-grid">
        <div className="lecture-watch-main">
          <section className="lecture-watch-main" aria-label="تشغيل المحاضرة">
            {!canPlay ? (
              <p className="lecture-empty" role="status">
                هذا الفيديو غير متاح للتضمين.
              </p>
            ) : active ? (
              <Suspense
                fallback={
                  <p className="lecture-empty" role="status">
                    جارٍ تحميل مشغّل YouTube…
                  </p>
                }
              >
                <Player item={item} controls={controls} start={start} />
              </Suspense>
            ) : (
              <div className="lecture-play-cover">
                <VideoPoster item={item} eager />
                <button className="btn" onClick={() => setActive(true)}>
                  <i className="fa-solid fa-play" aria-hidden="true" />{' '}
                  {resume ? 'متابعة من ' + durationLabel(resume) : 'تحميل المشغّل'}
                </button>
              </div>
            )}
            <div className="lecture-watch-toolbar">
              <p className="lecture-meta">
                {item.speaker ?? item.sourceName}
                {item.durationSeconds !== null && (
                  <>
                    {' '}
                    · <bdi>{durationLabel(item.durationSeconds)}</bdi>
                  </>
                )}
              </p>
              <div className="cluster">
                <SaveActions id={item.id} />
                <button
                  className="btn btn--secondary"
                  onClick={async () => {
                    const url = new URL(watchPath(item.id), window.location.origin).href
                    try {
                      await navigator.clipboard.writeText(url)
                      setShare('نُسخ رابط المحاضرة.')
                    } catch {
                      setShare(url)
                    }
                  }}
                >
                  مشاركة المحاضرة
                </button>
                <button className="btn btn--secondary" aria-expanded={notes} onClick={() => setNotes(!notes)}>
                  ملاحظاتي
                </button>
              </div>
            </div>
            {share && <p role="status">{share}</p>}
            {item.description && <p className="lecture-description">{item.description}</p>}
            {item.availability === 'unknown' && (
              <p className="lecture-meta">قابلية التشغيل بحسب إتاحة الفيديو على YouTube.</p>
            )}
            {item.availability === 'region-restricted' && (
              <p className="lecture-meta">قد يخضع هذا الفيديو لقيود جغرافية.</p>
            )}
            <a className="lecture-source" href={item.sourceUrl} target="_blank" rel="noopener noreferrer">
              فتح عند المصدر <i className="fa-solid fa-arrow-up-right-from-square" aria-hidden="true" />
            </a>
          </section>
        </div>
        {notes && (
          <Suspense fallback={<p role="status">جارٍ تحميل الملاحظات…</p>}>
            <Notes item={item} controls={controls} />
          </Suspense>
        )}
      </div>
      {!!related.length && (
        <section className="lecture-shelf" aria-labelledby="lecture-related">
          <h2 id="lecture-related">فيديوهات مرتبطة</h2>
          <div className="lecture-grid">
            {related.map((entry) => (
              <LectureTile key={entry.id} item={entry} />
            ))}
          </div>
        </section>
      )}
    </LibraryPage>
  )
}

export default function Watch() {
  const pathId = useParams().id
  const [params] = useSearchParams()
  const oldId = params.get('id') ?? ''
  const id =
    pathId ??
    (/^[1-9]\d*$/.test(oldId)
      ? archivedLectures(params.get('name') ?? '')[Number(oldId) - 1]?.id
      : undefined) ??
    ''
  const query = useLecture(id)
  const { library } = useLectureLibrary()
  const inLibrary =
    isVideoLecture(id) &&
    (id in library.progress ||
      id in library.favorites ||
      id in library.later ||
      library.notes.some((note) => note.lecture === id))
  const fallback = useMemo(
    () => legacyById.get(id) ?? (inLibrary ? savedVideo(id) : undefined),
    [id, inLibrary],
  )
  const item =
    query.data?.mediaType === 'video'
      ? query.data
      : legacyById.has(id) || query.isError
        ? fallback
        : undefined
  if (item) return <WatchContent key={id} item={item} resumeImmediately={params.get('resume') === '1'} />
  return (
    <LibraryPage title="مشاهدة المحاضرة">
      {isVideoLecture(id) ? (
        <CatalogState pending={query.isFetching} error={query.error} retry={() => void query.refetch()} />
      ) : (
        <p className="lecture-empty">هذا الرابط غير متاح في مكتبة الفيديوهات.</p>
      )}
      <Link to={base} className="btn btn--secondary lecture-more">
        تصفح المحاضرات
      </Link>
    </LibraryPage>
  )
}
