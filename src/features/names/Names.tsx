import { useEffect, useId, useRef, useState } from 'react'
import { PageHead } from '@/shared/PageHead'
import { useDivineNames } from '@/shared/worshipContent'
import { Search, fmt, useFilter } from '@/shared/ui'

function NameCard({ id, name, text }: { id: number; name: string; text: string }) {
  const meaning = useRef<HTMLParagraphElement>(null)
  const meaningId = useId()
  const [expanded, setExpanded] = useState(false)
  const [overflows, setOverflows] = useState(false)

  useEffect(() => {
    const paragraph = meaning.current
    if (!paragraph) return
    const observer = new ResizeObserver(() => {
      const lineHeight = parseFloat(getComputedStyle(paragraph).lineHeight)
      setOverflows(paragraph.scrollHeight > 3 * lineHeight + 1)
    })
    observer.observe(paragraph)
    return () => observer.disconnect()
  }, [])

  return (
    <article className="name-card card" data-expanded={expanded} data-overflows={overflows}>
      <div className="card-head">
        <h3 className="name">{name}</h3>
        <span className="star-badge card_id">{fmt(id)}</span>
      </div>
      <div className="name-card__meaning" id={meaningId}>
        <p ref={meaning}>{text}</p>
      </div>
      {(overflows || expanded) && (
        <button
          type="button"
          className="name-card__toggle icon-btn"
          aria-label={(expanded ? 'طي شرح ' : 'عرض الشرح الكامل لـ ') + name}
          aria-controls={meaningId}
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          <i className={'fa-solid ' + (expanded ? 'fa-chevron-up' : 'fa-chevron-down')} aria-hidden="true" />
        </button>
      )}
    </article>
  )
}

export default function Names() {
  const result = useDivineNames()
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
              <NameCard key={x.id + '-' + x.name} {...x} />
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
