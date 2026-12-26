import { PageHead } from '@/shared/PageHead'
import { z } from 'zod'
import { useResource } from '@/shared/api'
import { Search, useFilter } from '@/shared/ui'
import { fmt } from '@/shared/ui'
import { library } from '@/shared/api'
const names = z.array(z.object({ id: z.coerce.number(), name: z.string(), text: z.string() }))
export default function Names() {
  const result = useResource(library + '/NameOfAllah/', names)
  const filter = useFilter(result.data ?? [], (x) => x.name + ' ' + fmt(x.id) + ' ' + x.text)
  return (
    <main id="main">
      <PageHead
        label="أسماء الله الحسنى"
        title="أسماء الله الحسنى"
        description="تعرّف على معاني أسماء الله الحسنى."
      />
      <section className="section section--tight container Alaah_names">
        <div className="toolbar">
          <Search
            label="ابحث في الأسماء ومعانيها"
            accessibleName="ابحث في أسماء الله الحسنى"
            value={filter.value}
            change={filter.change}
          />
          <p className="toolbar__count" id="namesCount" aria-live="polite" hidden={!filter.count}>
            {filter.count}
          </p>
        </div>
        <div className="names-grid" id="namesGrid" hidden={result.isError} aria-busy={result.isPending}>
          {result.isPending ? (
            <>
              {' '}
              <div className="name-skeleton" aria-hidden="true">
                <span className="skeleton skeleton--line" style={{ width: '40%' }}></span>
                <span className="skeleton skeleton--line"></span>
                <span className="skeleton skeleton--line" style={{ width: '70%' }}></span>
              </div>
              <div className="name-skeleton" aria-hidden="true">
                <span className="skeleton skeleton--line" style={{ width: '40%' }}></span>
                <span className="skeleton skeleton--line"></span>
                <span className="skeleton skeleton--line" style={{ width: '70%' }}></span>
              </div>
              <div className="name-skeleton" aria-hidden="true">
                <span className="skeleton skeleton--line" style={{ width: '40%' }}></span>
                <span className="skeleton skeleton--line"></span>
                <span className="skeleton skeleton--line" style={{ width: '70%' }}></span>
              </div>
              <div className="name-skeleton" aria-hidden="true">
                <span className="skeleton skeleton--line" style={{ width: '40%' }}></span>
                <span className="skeleton skeleton--line"></span>
                <span className="skeleton skeleton--line" style={{ width: '70%' }}></span>
              </div>
              <div className="name-skeleton" aria-hidden="true">
                <span className="skeleton skeleton--line" style={{ width: '40%' }}></span>
                <span className="skeleton skeleton--line"></span>
                <span className="skeleton skeleton--line" style={{ width: '70%' }}></span>
              </div>
              <div className="name-skeleton" aria-hidden="true">
                <span className="skeleton skeleton--line" style={{ width: '40%' }}></span>
                <span className="skeleton skeleton--line"></span>
                <span className="skeleton skeleton--line" style={{ width: '70%' }}></span>
              </div>
              <div className="name-skeleton" aria-hidden="true">
                <span className="skeleton skeleton--line" style={{ width: '40%' }}></span>
                <span className="skeleton skeleton--line"></span>
                <span className="skeleton skeleton--line" style={{ width: '70%' }}></span>
              </div>
              <div className="name-skeleton" aria-hidden="true">
                <span className="skeleton skeleton--line" style={{ width: '40%' }}></span>
                <span className="skeleton skeleton--line"></span>
                <span className="skeleton skeleton--line" style={{ width: '70%' }}></span>
              </div>
              <div className="name-skeleton" aria-hidden="true">
                <span className="skeleton skeleton--line" style={{ width: '40%' }}></span>
                <span className="skeleton skeleton--line"></span>
                <span className="skeleton skeleton--line" style={{ width: '70%' }}></span>
              </div>
            </>
          ) : (
            filter.items.map((x) => (
              <article key={x.id + '-' + x.name} className="name-card card">
                <div className="card-head">
                  <h3 className="name">{x.name}</h3>
                  <span className="star-badge card_id">{fmt(x.id)}</span>
                </div>
                <p>{x.text}</p>
              </article>
            ))
          )}
        </div>
        <div className="empty" id="namesEmpty" hidden={!filter.empty}>
          <i className="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
          <h2>لا توجد نتائج مطابقة</h2>
          <p>جرّب كلمة أخرى.</p>
        </div>
        <div className="empty empty--error" id="namesError" hidden={!result.isError}>
          <i className="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>
          <h2>تعذّر تحميل الأسماء</h2>
          <p>تحقق من اتصالك بالإنترنت ثم حاول مرة أخرى.</p>
          <button
            type="button"
            className="btn btn--secondary"
            id="namesRetry"
            onClick={() => {
              void result.refetch()
            }}
          >
            <i className="fa-solid fa-rotate-right" aria-hidden="true"></i> إعادة المحاولة
          </button>
        </div>
      </section>
    </main>
  )
}
