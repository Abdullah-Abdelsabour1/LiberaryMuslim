import { useEffect, useState } from 'react'
import { useLocation, useParams, useSearchParams, Link } from 'react-router'
import { Search, fmt } from '@/shared/ui'
import { Shell, Feedback, HadithCard, base } from '../components/Common'
import { useCategories, useHadiths } from '../hooks/queries'
import { useHadithStorage, update } from '../hooks/storage'
export default function Explore() {
  const [params, setParams] = useSearchParams()
  const { categoryId } = useParams()
  const location = useLocation()
  const q = categoryId ? '' : (params.get('q') || '').slice(0, 200)
  const [draft, setDraft] = useState(q)
  const [previousQ, setPreviousQ] = useState(q)
  if (previousQ !== q) {
    setPreviousQ(q)
    setDraft(q)
  }
  const category = categoryId || params.get('category') || ''
  const grade = params.get('grade') || ''
  const rawPage = Number(params.get('page') || 1)
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1
  const categories = useCategories()
  const result = useHadiths({
    q,
    category: q ? '' : category,
    grade: !q && ['sahih', 'hasan', 'other'].includes(grade) ? grade : '',
    page,
  })
  const { history } = useHadithStorage()
  useEffect(() => {
    const timer = setTimeout(() => {
      const value = draft.trim().slice(0, 200)
      if (value !== q) {
        setParams(
          (prev) => {
            const next = new URLSearchParams(prev)
            if (value) {
              next.set('q', value)
              next.delete('category')
              next.delete('grade')
            } else next.delete('q')
            next.delete('page')
            return next
          },
          { replace: true },
        )
      }
    }, 350)
    return () => clearTimeout(timer)
  }, [draft, q, setParams])
  useEffect(() => {
    update((s) => ({
      ...s,
      resume: location.pathname + location.search,
      history: q.length >= 2 ? [q, ...s.history.filter((v) => v !== q)].slice(0, 8) : s.history,
    }))
  }, [location.pathname, location.search, q])
  function change(key: string, value: string) {
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      if (value) next.set(key, value)
      else next.delete(key)
      if (key !== 'page') next.delete('page')
      return next
    })
  }
  return (
    <Shell
      title={
        categoryId
          ? categories.data?.find((c) => c.slug === categoryId)?.title || 'أحاديث التصنيف'
          : 'مكتبة الأحاديث'
      }
    >
      {categoryId ? (
        <Link to={base + '/explore'}>البحث في جميع الأحاديث</Link>
      ) : (
        <>
          <Search label="ابحث في نصوص الأحاديث" value={draft} change={setDraft} />
          {history.length > 0 && (
            <div className="cluster hd-history">
              {history.map((v) => (
                <button key={v} className="btn btn--secondary" onClick={() => setDraft(v)}>
                  {v}
                </button>
              ))}
              <button className="btn btn--secondary" onClick={() => update((s) => ({ ...s, history: [] }))}>
                مسح سجل البحث
              </button>
            </div>
          )}
        </>
      )}
      {q ? (
        <p className="hd-muted">البحث في المكتبة كاملة؛ الجمع بين البحث والفلاتر غير مدعوم من المصدر.</p>
      ) : (
        <div className="hd-filters">
          {!categoryId && (
            <label>
              التصنيف
              <select className="input" value={category} onChange={(e) => change('category', e.target.value)}>
                <option value="">الكل</option>
                {categories.data?.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.title}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            الدرجة
            <select className="input" value={grade} onChange={(e) => change('grade', e.target.value)}>
              <option value="">الكل</option>
              <option value="sahih">صحيح</option>
              <option value="hasan">حسن</option>
              <option value="other">أخرى</option>
            </select>
          </label>
          <button className="btn btn--secondary" onClick={() => setParams({})}>
            إعادة ضبط
          </button>
        </div>
      )}
      {draft.trim() !== q && !categoryId ? (
        <p role="status">جارٍ تحديث البحث…</p>
      ) : q.length === 1 ? (
        <p>أدخل حرفين على الأقل للبحث.</p>
      ) : (
        <>
          <Feedback pending={result.isPending} error={result.error} retry={() => void result.refetch()} />
          {result.data && (
            <>
              <p role="status">{fmt(result.data.meta.total)} نتيجة</p>
              {!result.data.items.length && <p className="card card--pad empty">لا توجد أحاديث مطابقة.</p>}
              <div className="hd-list">
                {result.data.items.map((item) => (
                  <HadithCard key={item.id} item={item} />
                ))}
              </div>
              <nav className="cluster hd-pagination" aria-label="صفحات النتائج">
                <button
                  className="btn btn--secondary"
                  disabled={page <= 1}
                  onClick={() => change('page', String(page - 1))}
                >
                  السابق
                </button>
                <span>
                  {fmt(page)} / {fmt(result.data.meta.last_page)}
                </span>
                <button
                  className="btn"
                  disabled={page >= result.data.meta.last_page}
                  onClick={() => change('page', String(page + 1))}
                >
                  التالي
                </button>
              </nav>
            </>
          )}
        </>
      )}
    </Shell>
  )
}
