import { Link, useLocation, useSearchParams } from 'react-router'
import { isVideoLecture, savedVideo, useVideoLibrary } from './data'
import { useLectureLibrary } from './library'
import { base, LectureTile, LibraryPage } from './LibraryUI'

export default function Personal() {
  const path = useLocation().pathname
  const [params, setParams] = useSearchParams()
  const { library } = useLectureLibrary()
  const { videos } = useVideoLibrary()
  const continuing = path.endsWith('/continue-watching')
  const later = params.get('list') === 'later'
  const title = continuing ? 'أكمل المشاهدة' : 'المحفوظات'
  const byId = new Map(videos.map((item) => [item.id, item]))
  const entries = continuing
    ? Object.entries(library.progress)
        .filter(([, progress]) => !progress.complete && progress.seconds > 0)
        .map(([id, progress]) => [id, progress.at] as const)
    : Object.entries(later ? library.later : library.favorites)
  const ordered = entries.filter(([id]) => isVideoLecture(id)).sort((a, b) => b[1] - a[1])

  return (
    <LibraryPage title={title}>
      {!continuing && (
        <div className="lecture-chips" role="group" aria-label="قوائم المحفوظات">
          <button className="lecture-chip" aria-pressed={!later} onClick={() => setParams({})}>
            المفضلة
          </button>
          <button className="lecture-chip" aria-pressed={later} onClick={() => setParams({ list: 'later' })}>
            شاهد لاحقًا
          </button>
        </div>
      )}
      {ordered.length ? (
        <div className="lecture-grid">
          {ordered.map(([id]) => (
            <LectureTile key={id} item={byId.get(id) ?? savedVideo(id)} resume={continuing} />
          ))}
        </div>
      ) : (
        <div className="lecture-empty">
          <i className={'fa-regular ' + (continuing ? 'fa-circle-play' : 'fa-bookmark')} aria-hidden="true" />
          <p>
            {continuing ? 'لا توجد محاضرات بدأت مشاهدتها ولم تكملها.' : 'لا توجد محاضرات في هذه القائمة.'}
          </p>
          <Link className="btn btn--secondary" to={base}>
            تصفح المحاضرات
          </Link>
        </div>
      )}
    </LibraryPage>
  )
}
