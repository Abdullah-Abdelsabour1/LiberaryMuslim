import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Search } from '@/shared/ui'
import { Shell, Feedback, HadithCard, CategoryGrid, base } from './components/Common'
import { useCategories, useDaily, useRandom } from './hooks/queries'
import { useHadithStorage, update } from './hooks/storage'
export default function Hadith() {
  const [q, setQ] = useState('')
  const navigate = useNavigate()
  const daily = useDaily()
  const categories = useCategories()
  const random = useRandom()
  const { recent, resume, favorites } = useHadithStorage()
  const [expanded, setExpanded] = useState(false)
  return (
    <Shell title="من هدي النبي ﷺ">
      <div className="hd-hero">
        <p>تعرّف على الأحاديث النبوية، وابحث في مصادرها، واجعل من السنة رفيقًا ليومك.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            navigate(base + '/explore?' + new URLSearchParams({ q: q.trim() }))
          }}
        >
          <Search label="ابحث في الأحاديث" value={q} change={setQ} />
          <button className="btn" type="submit">
            بحث
          </button>
        </form>
        <div className="cluster">
          <Link className="btn btn--secondary" to={base + '/explore'}>
            تصفح الأحاديث
          </Link>
          <button className="btn btn--secondary" disabled={random.isPending} onClick={() => random.mutate()}>
            فاجئني بحديث
          </button>
          <Link className="btn btn--secondary" to={base + '/favorites'}>
            المفضلة ({favorites.length})
          </Link>
        </div>
      </div>
      {(random.isPending || random.error || random.data) && (
        <section className="hd-section">
          <h2>فاجئني بحديث</h2>
          <Feedback pending={random.isPending} error={random.error} retry={() => random.mutate()} />
          {!random.isPending && !random.error && random.data && <HadithCard item={random.data} />}
          <button className="btn" disabled={random.isPending} onClick={() => random.mutate()}>
            حديث آخر
          </button>
        </section>
      )}
      <section className="hd-section">
        <h2>حديث اليوم</h2>
        <p className="hd-muted">اختيار محفوظ لهذا اليوم على جهازك</p>
        <Feedback pending={daily.isPending} error={daily.error} retry={() => void daily.refetch()} />
        {!daily.error && daily.data && <HadithCard item={daily.data} />}
      </section>
      <section className="hd-section">
        <h2>اكتشف الأحاديث</h2>
        <Feedback
          pending={categories.isPending}
          error={categories.error}
          retry={() => void categories.refetch()}
        />
        {categories.data && (
          <>
            <CategoryGrid items={expanded ? categories.data : categories.data.slice(0, 8)} />
            {categories.data.length > 8 && (
              <button className="btn btn--secondary" onClick={() => setExpanded((v) => !v)}>
                {expanded ? 'عرض أقل' : 'المزيد من التصنيفات'}
              </button>
            )}
            {!categories.data.length && <p>لا توجد تصنيفات متاحة.</p>}
          </>
        )}
      </section>
      {resume && (
        <Link className="btn" to={resume}>
          متابعة التصفح
        </Link>
      )}
      {recent.length > 0 && (
        <section className="hd-section">
          <h2>شوهد مؤخراً</h2>
          <button className="btn btn--secondary" onClick={() => update((s) => ({ ...s, recent: [] }))}>
            مسح السجل
          </button>
          <div className="hd-grid">
            {recent.map((h) => (
              <Link className="card card--pad" key={h.id} to={base + '/details/' + h.id}>
                {h.title || h.text.slice(0, 100)}
              </Link>
            ))}
          </div>
        </section>
      )}
    </Shell>
  )
}
