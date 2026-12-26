import { Link, NavLink } from 'react-router'
import { copy, toast, fmt } from '@/shared/ui'
import { PageHead } from '@/shared/PageHead'
import { ApiError, type Hadith, type Category } from '../api/hadith'
import { toggleFavorite, useHadithStorage } from '../hooks/storage'
import type { ReactNode } from 'react'
import '../hadith.css'
export const base = '/hadith'
export function Shell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main id="main" className="hd" dir="rtl">
      <PageHead
        label={title}
        title={title}
        parent={title === 'من هدي النبي ﷺ' ? undefined : { href: base, label: 'الأحاديث' }}
      />
      <section className="container section hd-body">
        <nav className="cluster hd-nav" aria-label="أقسام الأحاديث">
          <NavLink end to={base}>
            الرئيسية
          </NavLink>
          <NavLink to={base + '/explore'}>المكتبة</NavLink>
          <NavLink to={base + '/favorites'}>المفضلة</NavLink>
        </nav>
        {children}
      </section>
    </main>
  )
}
export function Feedback({ pending, error, retry }: { pending: boolean; error: unknown; retry: () => void }) {
  if (pending)
    return (
      <div className="card card--pad hd-loading" role="status" aria-busy="true">
        <span className="skeleton skeleton--line" />
        جارٍ تحميل الأحاديث…
      </div>
    )
  if (error)
    return (
      <div className="card card--pad empty" role="alert">
        <p>
          {error instanceof ApiError
            ? error.message
            : !navigator.onLine
              ? 'لا يوجد اتصال بالإنترنت.'
              : 'تعذر تحميل البيانات من HadithShare. تحقق من الاتصال ثم حاول مجدداً.'}
        </p>
        <button className="btn" onClick={retry}>
          إعادة المحاولة
        </button>
      </div>
    )
  return null
}
export function HadithCard({ item, details = false }: { item: Hadith; details?: boolean }) {
  const { favorites, font } = useHadithStorage()
  const saved = favorites.some((h) => h.id === item.id)
  const text = [item.text, item.reference, item.attribution, item.grade, 'HadithShare: ' + item.url]
    .filter(Boolean)
    .join('\n')
  const link = base + '/details/' + item.id
  async function share() {
    try {
      const url = new URL(link, window.location.origin).href
      if (navigator.share) await navigator.share({ title: item.title || 'حديث نبوي', text, url })
      else await copy(text + '\n' + url)
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) toast('تعذرت المشاركة', true)
    }
  }
  return (
    <article className="card card--pad hd-card">
      {item.title && <h2>{item.title}</h2>}
      <p className="hd-text" style={{ fontSize: font }}>
        {item.text}
      </p>
      {!item.complete && <p className="hd-muted">نص البطاقة كما ورد من المصدر؛ النص الكامل غير متوفر.</p>}
      <div className="cluster hd-meta">
        {item.grade && <span className="hd-grade">{item.grade}</span>}
        {item.reference && <span>{item.reference}</span>}
        {item.attribution && <span>{item.attribution}</span>}
      </div>
      <div className="hd-muted">
        المصدر:{' '}
        {item.sourceUrl ? (
          <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer">
            {item.source || 'المصدر الأصلي'}
          </a>
        ) : (
          item.source
        )}{' '}
        ·{' '}
        <a href={item.url} target="_blank" rel="noopener noreferrer">
          HadithShare
        </a>
      </div>
      <div className="cluster hd-actions">
        <button className="btn btn--secondary" onClick={() => void copy(text)}>
          نسخ
        </button>
        <button className="btn btn--secondary" onClick={() => void share()}>
          مشاركة
        </button>
        <button className="btn btn--secondary" aria-pressed={saved} onClick={() => toggleFavorite(item)}>
          {saved ? 'إزالة الحفظ' : 'حفظ'}
        </button>
        {!details && (
          <Link className="btn" to={link}>
            التفاصيل
          </Link>
        )}
      </div>
      {details && (
        <>
          {item.explanation && (
            <section className="hd-explanation">
              <h2>شرح الحديث من المصدر</h2>
              <p>{item.explanation}</p>
            </section>
          )}
          <div className="cluster">
            {item.categories.map((c) => (
              <Link key={c.id} to={base + '/categories/' + encodeURIComponent(c.slug)}>
                {c.title}
              </Link>
            ))}
          </div>
        </>
      )}
    </article>
  )
}
export function CategoryGrid({ items }: { items: Category[] }) {
  return (
    <div className="hd-grid">
      {items.map((c) => (
        <Link
          className="card card--pad hd-category"
          key={c.id}
          to={base + '/categories/' + encodeURIComponent(c.slug)}
        >
          <i className="fa-solid fa-book-open" aria-hidden="true" />
          <strong>{c.title}</strong>
          {c.hadiths_count !== undefined && <small>{fmt(c.hadiths_count)} حديث</small>}
        </Link>
      ))}
    </div>
  )
}
