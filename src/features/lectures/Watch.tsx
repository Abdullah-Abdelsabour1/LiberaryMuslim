import { lazy, Suspense, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { useLecture } from './data'
import { useLectureLibrary } from './library'
import { base, CatalogState, LibraryPage, SaveActions } from './LibraryUI'
import { durationLabel, videoId, watchPath, type Lecture } from './model'
import Player, { type Controls } from './Player'

const Notes = lazy(() => import('./Notes'))

function WatchContent({ item, resumeImmediately }: { item: Lecture; resumeImmediately: boolean }) {
  const library = useLectureLibrary()
  const progress = library.progress[item.id]
  const resume =
    progress && !progress.complete && (!item.durationSeconds || progress.seconds < item.durationSeconds - 2)
      ? progress.seconds
      : 0
  const [attempt, setAttempt] = useState(0)
  const [start] = useState(resume)
  const [notes, setNotes] = useState(false)
  const [share, setShare] = useState('')
  const controls = useRef<Controls>(null)
  return (
    <LibraryPage title={item.title}>
      <div className="lecture-watch-grid">
        <section className="lecture-watch-main" aria-label="تشغيل المحاضرة">
          <Player
            key={attempt}
            item={item}
            controls={controls}
            start={start}
            autoplay={resumeImmediately && start > 0}
            retry={() => setAttempt((previous) => previous + 1)}
          />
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
              <button
                className="btn btn--secondary"
                aria-expanded={notes}
                aria-controls={notes ? 'lecture-notes' : undefined}
                onClick={() => setNotes(!notes)}
              >
                ملاحظاتي
              </button>
            </div>
          </div>
          {share && <p role="status">{share}</p>}
        </section>
        {notes && (
          <Suspense fallback={<p role="status">جارٍ تحميل الملاحظات…</p>}>
            <Notes item={item} controls={controls} />
          </Suspense>
        )}
        <div className="lecture-watch-main">
          {item.description && <p className="lecture-description">{item.description}</p>}
          {item.availability === 'region-restricted' && (
            <p className="lecture-meta">قد يخضع هذا الفيديو لقيود جغرافية.</p>
          )}
          <a className="lecture-source" href={item.sourceUrl} target="_blank" rel="noopener noreferrer">
            فتح عند المصدر <i className="fa-solid fa-arrow-up-right-from-square" aria-hidden="true" />
          </a>
        </div>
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
