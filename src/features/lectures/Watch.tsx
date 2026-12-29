import { lazy, Suspense, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { useLecture } from './data'
import { useLectureLibrary } from './library'
import { base, CatalogState, LibraryPage, SaveActions, VideoPoster } from './LibraryUI'
import { durationLabel, videoId, watchPath, type Lecture } from './model'
import type { Controls } from './Player'

const Player = lazy(() => import('./Player'))
const Notes = lazy(() => import('./Notes'))

function WatchContent({ item, resumeImmediately }: { item: Lecture; resumeImmediately: boolean }) {
  const library = useLectureLibrary()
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
  return (
    <LibraryPage title={item.title}>
      <div className="lecture-watch-grid">
        <div className="lecture-watch-main">
          <section className="lecture-watch-main" aria-label="تشغيل المحاضرة">
            {active ? (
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
                {item.sourceName}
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
    </LibraryPage>
  )
}

export default function Watch() {
  const [params] = useSearchParams()
  const id = (useParams().id ?? params.get('id') ?? '').replace(/^youtube-/, '')
  const query = useLecture(id)
  const item = query.isSuccess ? query.data : undefined
  if (item) return <WatchContent key={id} item={item} resumeImmediately={params.get('resume') === '1'} />
  return (
    <LibraryPage title="مشاهدة المحاضرة">
      {videoId.test(id) ? (
        <CatalogState pending={query.isPending} error={query.error} retry={() => void query.refetch()} />
      ) : (
        <p className="lecture-empty">هذا الرابط غير متاح في مكتبة الفيديوهات.</p>
      )}
      <Link to={base} className="btn btn--secondary lecture-more">
        تصفح المحاضرات
      </Link>
    </LibraryPage>
  )
}
