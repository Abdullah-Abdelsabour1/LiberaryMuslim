import { Link, useLocation, useSearchParams } from 'react-router'
import { useLectures } from './data'
import { videoId } from './model'
import { useLectureLibrary } from './library'
import { base, CatalogState, LectureTile, LibraryPage } from './LibraryUI'

export default function Personal() {
  const path = useLocation().pathname
  const [params, setParams] = useSearchParams()
  const library = useLectureLibrary()
  const continuing = path.endsWith('/continue-watching')
  const later = params.get('list') === 'later'
  const title = continuing ? 'أكمل المشاهدة' : 'المحفوظات'
  const entries = continuing
    ? Object.entries(library.progress)
        .filter(([, progress]) => !progress.complete && progress.seconds > 0)
        .map(([id, progress]) => [id, progress.at] as const)
    : Object.entries(later ? library.later : library.favorites)
  const ordered = entries.filter(([id]) => videoId.test(id)).sort((a, b) => b[1] - a[1])

  const query = useLectures(ordered.map(([id]) => id))
  const byId = new Map(query.data?.map((item) => [item.id, item]))
  return (
    <LibraryPage title={title}>
      {!continuing && (
        <div className="filter-chips" role="group" aria-label="قوائم المحفوظات">
          <button className="filter-chip" aria-pressed={!later} onClick={() => setParams({})}>
            المفضلة
          </button>
          <button className="filter-chip" aria-pressed={later} onClick={() => setParams({ list: 'later' })}>
            شاهد لاحقًا
          </button>
        </div>
      )}
      {ordered.length && !query.isSuccess ? (
        <CatalogState pending={query.isPending} error={query.error} retry={() => void query.refetch()} />
      ) : byId.size ? (
        <div className="lecture-grid">
          {ordered.map(
            ([id]) => byId.has(id) && <LectureTile key={id} item={byId.get(id)!} resume={continuing} />,
          )}
        </div>
      ) : (
        <div className="lecture-empty">
          <i className={'fa-regular ' + (continuing ? 'fa-circle-play' : 'fa-bookmark')} aria-hidden="true" />
          <p>
            {ordered.length
              ? 'الفيديوهات المحددة لم تعد متاحة على YouTube.'
              : continuing
                ? 'لا توجد محاضرات بدأت مشاهدتها ولم تكملها.'
                : 'لا توجد محاضرات في هذه القائمة.'}
          </p>
          <Link className="btn btn--secondary" to={base}>
            تصفح المحاضرات
          </Link>
        </div>
      )}
    </LibraryPage>
  )
}
