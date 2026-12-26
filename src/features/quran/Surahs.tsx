import { Link } from 'react-router'
import { PageHead } from '@/shared/PageHead'
import { z } from 'zod'
import { useResource } from '@/shared/api'
import { Search, useFilter } from '@/shared/ui'
import { fmt } from '@/shared/ui'
import { quran } from '@/shared/api'
import { surah } from './schema'
const index = z.object({ data: z.array(surah) })
const kind = (x: string) => (x === 'Meccan' ? 'مَكِيَّة' : 'مَدَنِيَّة')
export default function Surahs() {
  const result = useResource(quran + '/surah', index)
  const filter = useFilter(result.data?.data ?? [], (s) =>
    [fmt(s.number), s.name, kind(s.revelationType), fmt(s.numberOfAyahs), 'آية'].join(' '),
  )
  return (
    <main id="main">
      <PageHead
        label="المصحف"
        title="المصحف كامل"
        description="اختر السورة للقراءة، ثم اضغط على أي آية لعرض تفسيرها."
        parent={{ href: '/quran', label: 'القرآن الكريم' }}
      />
      <section className="section section--tight container swar">
        <div className="toolbar">
          <Search
            label="ابحث باسم السورة"
            accessibleName="ابحث باسم السورة"
            id="searchBox"
            value={filter.value}
            change={filter.change}
          />
          <p className="toolbar__count" id="surahCount" aria-live="polite" hidden={!filter.count}>
            {filter.count}
          </p>
        </div>
        <div className="surah-grid" id="surahaContainer" hidden={result.isError} aria-busy={result.isPending}>
          {result.isPending ? (
            <>
              {' '}
              <div className="surah-skeleton" aria-hidden="true">
                <span className="skeleton"></span>
                <div>
                  <span className="skeleton skeleton--line" style={{ width: '55%' }}></span>
                  <span className="skeleton skeleton--line" style={{ width: '35%' }}></span>
                </div>
              </div>
              <div className="surah-skeleton" aria-hidden="true">
                <span className="skeleton"></span>
                <div>
                  <span className="skeleton skeleton--line" style={{ width: '55%' }}></span>
                  <span className="skeleton skeleton--line" style={{ width: '35%' }}></span>
                </div>
              </div>
              <div className="surah-skeleton" aria-hidden="true">
                <span className="skeleton"></span>
                <div>
                  <span className="skeleton skeleton--line" style={{ width: '55%' }}></span>
                  <span className="skeleton skeleton--line" style={{ width: '35%' }}></span>
                </div>
              </div>
              <div className="surah-skeleton" aria-hidden="true">
                <span className="skeleton"></span>
                <div>
                  <span className="skeleton skeleton--line" style={{ width: '55%' }}></span>
                  <span className="skeleton skeleton--line" style={{ width: '35%' }}></span>
                </div>
              </div>
              <div className="surah-skeleton" aria-hidden="true">
                <span className="skeleton"></span>
                <div>
                  <span className="skeleton skeleton--line" style={{ width: '55%' }}></span>
                  <span className="skeleton skeleton--line" style={{ width: '35%' }}></span>
                </div>
              </div>
              <div className="surah-skeleton" aria-hidden="true">
                <span className="skeleton"></span>
                <div>
                  <span className="skeleton skeleton--line" style={{ width: '55%' }}></span>
                  <span className="skeleton skeleton--line" style={{ width: '35%' }}></span>
                </div>
              </div>
              <div className="surah-skeleton" aria-hidden="true">
                <span className="skeleton"></span>
                <div>
                  <span className="skeleton skeleton--line" style={{ width: '55%' }}></span>
                  <span className="skeleton skeleton--line" style={{ width: '35%' }}></span>
                </div>
              </div>
              <div className="surah-skeleton" aria-hidden="true">
                <span className="skeleton"></span>
                <div>
                  <span className="skeleton skeleton--line" style={{ width: '55%' }}></span>
                  <span className="skeleton skeleton--line" style={{ width: '35%' }}></span>
                </div>
              </div>
              <div className="surah-skeleton" aria-hidden="true">
                <span className="skeleton"></span>
                <div>
                  <span className="skeleton skeleton--line" style={{ width: '55%' }}></span>
                  <span className="skeleton skeleton--line" style={{ width: '35%' }}></span>
                </div>
              </div>
              <div className="surah-skeleton" aria-hidden="true">
                <span className="skeleton"></span>
                <div>
                  <span className="skeleton skeleton--line" style={{ width: '55%' }}></span>
                  <span className="skeleton skeleton--line" style={{ width: '35%' }}></span>
                </div>
              </div>
              <div className="surah-skeleton" aria-hidden="true">
                <span className="skeleton"></span>
                <div>
                  <span className="skeleton skeleton--line" style={{ width: '55%' }}></span>
                  <span className="skeleton skeleton--line" style={{ width: '35%' }}></span>
                </div>
              </div>
              <div className="surah-skeleton" aria-hidden="true">
                <span className="skeleton"></span>
                <div>
                  <span className="skeleton skeleton--line" style={{ width: '55%' }}></span>
                  <span className="skeleton skeleton--line" style={{ width: '35%' }}></span>
                </div>
              </div>
            </>
          ) : (
            filter.items.map((s) => (
              <Link
                key={s.number}
                className="surah-card card"
                to={'/quran/read?id=' + s.number}
                data-surahnumber={s.number}
                aria-label={'قراءة وتفسير ' + s.name}
              >
                <span className="star-badge surahId">{fmt(s.number)}</span>
                <span className="surah-card__body">
                  <span className="surah-card__name SwarName">{s.name}</span>
                  <span className="surah-card__meta">
                    <span className="chip">{kind(s.revelationType)}</span>
                    <span>{fmt(s.numberOfAyahs)} آية</span>
                  </span>
                </span>
                <i className="fa-solid fa-arrow-left surah-card__go" aria-hidden="true" />
              </Link>
            ))
          )}
        </div>
        <div className="empty" id="surahEmpty" hidden={!filter.empty}>
          <i className="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
          <h2>لا توجد سورة بهذا الاسم</h2>
          <p>تحقق من كتابة الاسم أو جرّب كلمة أقصر.</p>
        </div>
        <div className="empty empty--error" id="surahError" hidden={!result.isError}>
          <i className="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>
          <h2>تعذّر تحميل قائمة السور</h2>
          <p>تحقق من اتصالك بالإنترنت ثم حاول مرة أخرى.</p>
          <button
            type="button"
            className="btn btn--secondary"
            id="surahRetry"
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
