import { useSearchParams } from 'react-router'
import { normalize } from '@/shared/ui'
import { archiveNames } from './catalog'
import { useCategoryFeed, CatalogError, useVideoLibrary } from './data'
import { CatalogState, LectureTile, LibraryPage } from './LibraryUI'
import { topics } from './model'

export default function Preachers() {
  const [params, setParams] = useSearchParams()
  const search = (params.get('q') ?? '').slice(0, 120)
  const keyword = normalize(search)
  const category = params.get('category') ?? ''
  const person = params.get('speaker')
  const searching = Boolean(keyword || person)
  const feed = useCategoryFeed(Object.hasOwn(topics, category) ? category : 'all', !searching)
  const missing = feed.error instanceof CatalogError && [404, 410].includes(feed.error.status)
  const { videos: catalog, query } = useVideoLibrary(searching || missing)
  const remote = feed.data?.pages.flatMap((page) => page.items) ?? []
  const entries = new Map(remote.map((item) => [item.id, item]))
  if (!searching && !feed.hasNextPage) {
    const buckets = new Map<string, typeof catalog>()
    for (const item of catalog) {
      const key = item.categories[0] ?? ''
      if (!buckets.has(key)) buckets.set(key, [])
      buckets.get(key)!.push(item)
    }
    const largest = Math.max(0, ...Array.from(buckets.values(), group => group.length))
    for (let i = 0; i < largest; i++)
      for (const group of buckets.values())
        if (group[i] && !entries.has(group[i].id)) entries.set(group[i].id, group[i])
  }
  const videos = searching ? catalog : [...entries.values()]
  const shown = Math.max(12, searching ? 0 : remote.length, Number(params.get('shown')) || 12)
  const loading = searching ? query.isLoading : feed.isLoading
  const results = videos.filter(
    (item) =>
      (!category || item.categories.includes(category)) &&
      (!person || person === item.speakerId || item.authors?.some((author) => author.id === person)) &&
      (!keyword ||
        normalize(
          [
            item.title,
            item.speaker,
            item.sourceName,
            archiveNames.get(item.id),
            ...(item.authors?.map(({ name }) => name) ?? []),
            ...item.categories.map((key) => topics[key]),
          ].join(' '),
        ).includes(keyword)),
  )

  function change(key: string, value: string, replace = false) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    if (key !== 'shown') next.delete('shown')
    setParams(next, { replace, preventScrollReset: true })
  }

  return (
    <LibraryPage
      banner
      title="المحاضرات الدينية"
      actions={
        <label className="lecture-search">
          <i className="fa-solid fa-magnifying-glass" aria-hidden="true" />
          <input
            className="input"
            type="search"
            aria-label="ابحث عن محاضرة أو شيخ"
            placeholder="ابحث عن محاضرة أو شيخ"
            maxLength={120}
            value={search}
            onChange={(event) => change('q', event.target.value, true)}
          />
        </label>
      }
    >
      <section className="lecture-shelf" aria-label="مكتبة الفيديوهات">
        <div className="lecture-chips" role="group" aria-label="تصنيفات المحاضرات">
          {[['', 'الكل'], ...Object.entries(topics)].map(([id, name]) => (
            <button
              key={id}
              type="button"
              className="lecture-chip"
              aria-pressed={category === id}
              onClick={() => change('category', id)}
            >
              {name}
            </button>
          ))}
        </div>

        {person && (
          <button className="btn btn--secondary btn--sm lecture-more" onClick={() => change('speaker', '')}>
            مسح اختيار المحاضر
          </button>
        )}
        {loading ? (
          <div className="lecture-grid" aria-label="جارٍ تحميل الفيديوهات" aria-busy="true">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="skeleton lecture-poster" />
            ))}
          </div>
        ) : results.length ? (
          <div className="lecture-grid">
            {results.slice(0, shown).map((item) => (
              <LectureTile key={item.id} item={item} />
            ))}
          </div>
        ) : (feed.error && !searching) || (query.error && searching) ? null : (
          <p className="lecture-empty">لا توجد محاضرات مطابقة. جرّب بحثًا أو تصنيفًا آخر.</p>
        )}
        {(results.length > shown || (!searching && feed.hasNextPage)) && (
          <button
            className="btn btn--secondary lecture-more"
            disabled={feed.isFetchingNextPage}
            onClick={async () => {
              if (!searching && results.length <= shown && feed.hasNextPage) {
                await feed.fetchNextPage()
                return
              }
              change('shown', String(shown + 12))
            }}
          >
            عرض المزيد
          </button>
        )}
        {!searching && feed.error && (
          <CatalogState pending={false} error={feed.error} retry={() => void feed.refetch()} />
        )}
        {searching && query.error && (
          <CatalogState pending={false} error={query.error} retry={() => void query.refetch()} />
        )}
      </section>
    </LibraryPage>
  )
}
