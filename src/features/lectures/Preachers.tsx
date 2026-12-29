import { useSearchParams } from 'react-router'
import { isLectureCategory, lectureCategories } from './categories'
import { useYoutubeVideos } from './data'
import { CatalogState, LectureSkeleton, LectureTile, LibraryPage } from './LibraryUI'

export default function Preachers() {
  const [params, setParams] = useSearchParams()
  const search = (params.get('q') ?? '').trim().slice(0, 120)
  const requestedCategory = params.get('category') ?? ''
  const category = isLectureCategory(requestedCategory) ? requestedCategory : ''
  const feed = useYoutubeVideos(search, category)
  const videos = [
    ...new Map(feed.data?.pages.flatMap((page) => page.items).map((item) => [item.id, item])).values(),
  ]
  const skeletonCount = feed.isPending ? 8 : feed.isFetchingNextPage ? 4 : 0

  function updateFilters(q: string, nextCategory: string) {
    const next = new URLSearchParams()
    if (q) next.set('q', q)
    if (nextCategory) next.set('category', nextCategory)
    setParams(next, { preventScrollReset: true })
  }

  return (
    <LibraryPage
      banner
      title="المحاضرات"
      actions={
        <form
          className="lecture-search-form"
          role="search"
          key={search}
          onSubmit={(event) => {
            event.preventDefault()
            const q = String(new FormData(event.currentTarget).get('q') ?? '').trim()
            updateFilters(q, category)
          }}
        >
          <input
            className="input"
            type="search"
            name="q"
            aria-label="ابحث في المحاضرات"
            placeholder="ابحث في المحاضرات"
            maxLength={120}
            defaultValue={search}
          />
          <button className="btn btn--secondary" type="submit">
            بحث
          </button>
        </form>
      }
    >
      <section className="lecture-shelf" aria-label="مكتبة الفيديوهات">
        <div className="filter-chips" role="group" aria-label="تصنيفات المحاضرات">
          <button className="filter-chip" aria-pressed={!category} onClick={() => updateFilters(search, '')}>
            الكل
          </button>
          {Object.entries(lectureCategories).map(([id, topic]) => (
            <button
              key={id}
              className="filter-chip"
              aria-pressed={category === id}
              onClick={() => updateFilters(search, id)}
            >
              {topic.label}
            </button>
          ))}
        </div>
        {feed.isError ? (
          <CatalogState pending={false} error={feed.error} retry={() => void feed.refetch()} />
        ) : (
          <>
            {skeletonCount > 0 && (
              <p className="sr-only" role="status">
                جارٍ تحميل المحاضرات…
              </p>
            )}
            {videos.length || skeletonCount ? (
              <div className="lecture-grid" aria-busy={skeletonCount > 0}>
                {videos.map((item) => (
                  <LectureTile key={item.id} item={item} />
                ))}
                {Array.from({ length: skeletonCount }, (_, index) => (
                  <LectureSkeleton key={index} />
                ))}
              </div>
            ) : (
              <p className="lecture-empty" role="status">
                {feed.hasNextPage
                  ? 'لا توجد فيديوهات قابلة للتشغيل في هذه الدفعة. يمكنك تحميل المزيد.'
                  : 'لا توجد فيديوهات متاحة لهذه النتائج.'}
              </p>
            )}
            {feed.hasNextPage && (
              <button
                className="btn btn--secondary lecture-more"
                disabled={feed.isFetching}
                onClick={() => void feed.fetchNextPage()}
              >
                {feed.isFetchingNextPage ? 'جارٍ التحميل…' : 'عرض المزيد'}
              </button>
            )}
          </>
        )}
      </section>
    </LibraryPage>
  )
}
