import { useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { PageHead } from '@/shared/PageHead'
import { closeOnBackdrop } from '@/shared/dialog'
import { copy, fmt, Search, useFilter } from '@/shared/ui'
import { duaGroups, duaTopics, useDuas, type Dua } from './useDuas'
import { formatDuaReference } from './duaReference'
import { useFavoriteDuas } from './useFavoriteDuas'
import './duas.css'

const pageSize = 12
const filterLabels = {
  all: 'الكل',
  quran: duaGroups.quran,
  prophetic: duaGroups.prophetic,
  ...duaTopics,
  other: duaGroups.other,
}
type Filter = keyof typeof filterLabels
const filterKeys = Object.keys(filterLabels) as Filter[]

function matchesFilter(dua: Dua, category: Filter) {
  return category === 'all' || dua.group === category || dua.topic === category
}

function DuaText({ dua }: { dua: Dua }) {
  return (
    <>
      <p className="dua-text">{dua.text}</p>
      {dua.reference && (
        <p className="dua-reference">
          المرجع <bdi dir="auto">{formatDuaReference(dua.reference)}</bdi>
        </p>
      )}
    </>
  )
}

export default function Duas() {
  const [params] = useSearchParams()
  const savedView = params.get('view') === 'saved'
  const saved = useFavoriteDuas()
  const result = useDuas(!savedView)
  const [category, setCategory] = useState<Filter>('all')
  const [limit, setLimit] = useState(pageSize)
  const [opened, setOpened] = useState<Dua | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const favoritesLink = useRef<HTMLAnchorElement>(null)
  const collection = savedView ? saved.favorites : (result.data ?? [])
  const categories = filterKeys.filter((key) => collection.some((dua) => matchesFilter(dua, key)))
  const active = categories.includes(category) ? category : 'all'
  const filter = useFilter(
    active === 'all' ? collection : collection.filter((dua) => matchesFilter(dua, active)),
    (dua) => dua.text + ' ' + dua.reference + ' ' + formatDuaReference(dua.reference),
  )
  const pending = !savedView && result.isPending
  const failed = !savedView && result.isError
  const savedIds = new Set(saved.favorites.map(({ id }) => id))

  function changeView() {
    setCategory('all')
    setLimit(pageSize)
    filter.change('')
  }

  function openDua(dua: Dua) {
    setOpened(dua)
    dialog.current?.showModal()
  }

  return (
    <main id="main" className="duas-page">
      <PageHead label="الأدعية" title="الأدعية" />
      <section className="section section--tight container container--narrow" aria-label="مكتبة الأدعية">
        <div className="duas-toolbar">
          <nav className="duas-views" aria-label="عرض الأدعية">
            <Link
              className={'btn' + (savedView ? ' btn--secondary' : '')}
              to="/duas"
              aria-current={savedView ? undefined : 'page'}
              onClick={changeView}
            >
              كل الأدعية
            </Link>
            <Link
              ref={favoritesLink}
              className={'btn' + (savedView ? '' : ' btn--secondary')}
              to="/duas?view=saved"
              aria-current={savedView ? 'page' : undefined}
              onClick={changeView}
            >
              <i className="fa-regular fa-bookmark" aria-hidden="true" /> المفضلة
            </Link>
          </nav>
          <Search
            label="ابحث في نص الدعاء أو المرجع"
            value={filter.value}
            change={(value) => {
              setLimit(pageSize)
              filter.change(value)
            }}
          />
          {categories.length > 1 && (
            <div className="filter-chips" role="group" aria-label="تصنيفات الأدعية">
              {categories.map((key) => (
                <button
                  className="filter-chip"
                  type="button"
                  key={key}
                  aria-pressed={active === key}
                  onClick={() => {
                    setCategory(key)
                    setLimit(pageSize)
                  }}
                >
                  {filterLabels[key]}
                </button>
              ))}
            </div>
          )}
        </div>
        <p className="duas-count" role="status">
          {pending ? 'جارٍ تحميل الأدعية…' : !failed && fmt(filter.items.length) + ' دعاء'}
        </p>
        {failed && (
          <div className="empty empty--error" role="alert">
            <h2>تعذّر تحميل الأدعية</h2>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => void result.refetch()}
              disabled={result.isFetching}
            >
              إعادة المحاولة
            </button>
          </div>
        )}
        {!pending && !failed && !filter.items.length && (
          <div className="empty">
            <h2>{savedView && !collection.length ? 'مفضلتك فارغة' : 'لا توجد أدعية مطابقة'}</h2>
            {savedView && !collection.length ? (
              <Link to="/duas" onClick={changeView} className="btn btn--secondary">
                تصفّح الأدعية
              </Link>
            ) : (
              filter.value && (
                <button type="button" className="btn btn--secondary" onClick={() => filter.change('')}>
                  عرض النتائج بدون البحث
                </button>
              )
            )}
          </div>
        )}
        <div className="duas-list" aria-busy={pending || result.isFetching}>
          {pending &&
            [0, 1, 2].map((key) => (
              <div className="dua-card card" key={key} aria-hidden="true">
                <span className="skeleton skeleton--line" />
                <span className="skeleton skeleton--line dua-skeleton-short" />
              </div>
            ))}
          {!pending &&
            !failed &&
            filter.items.slice(0, limit).map((dua) => {
              const favorite = savedIds.has(dua.id)
              return (
                <article className="dua-card card" key={dua.id}>
                  <DuaText dua={dua} />
                  <div className="dua-actions">
                    <button type="button" className="btn btn--secondary" onClick={() => void copy(dua.text)}>
                      <i className="fa-regular fa-copy" aria-hidden="true" /> نسخ
                    </button>
                    <button
                      type="button"
                      className="btn btn--secondary"
                      aria-pressed={favorite}
                      onClick={() => {
                        if (saved.toggle(dua) && savedView && favorite) favoritesLink.current?.focus()
                      }}
                    >
                      <i
                        className={(favorite ? 'fa-solid' : 'fa-regular') + ' fa-bookmark'}
                        aria-hidden="true"
                      />
                      {favorite ? 'إزالة من المفضلة' : 'حفظ في المفضلة'}
                    </button>
                    <button type="button" className="btn btn--secondary" onClick={() => openDua(dua)}>
                      قراءة الدعاء
                    </button>
                  </div>
                </article>
              )
            })}
        </div>
        {!pending && !failed && limit < filter.items.length && (
          <button
            type="button"
            className="btn btn--secondary duas-more"
            onClick={() => setLimit(limit + pageSize)}
          >
            عرض المزيد
          </button>
        )}
      </section>
      <dialog
        className="dua-dialog card"
        ref={dialog}
        aria-labelledby="dua-reading-title"
        onClick={closeOnBackdrop}
        onClose={() => setOpened(null)}
      >
        <div className="dua-dialog-head">
          <h2 id="dua-reading-title">قراءة الدعاء</h2>
          <button
            type="button"
            className="icon-btn"
            aria-label="إغلاق الدعاء"
            onClick={() => dialog.current?.close()}
          >
            <i className="fa-solid fa-xmark" aria-hidden="true" />
          </button>
        </div>
        {opened && <DuaText dua={opened} />}
      </dialog>
    </main>
  )
}
