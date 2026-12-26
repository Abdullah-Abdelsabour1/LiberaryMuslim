import { PageHead } from '@/shared/PageHead'
import { useState, useRef } from 'react'
import { Search, fmt, normalize } from '@/shared/ui'
import { books } from './data'

export default function Books() {
  const [query, setQuery] = useState(''),
    [category, setCategory] = useState('All'),
    [current, setPage] = useState(1)
  const grid = useRef<HTMLDivElement>(null)
  const matches = books.filter(
    (b) =>
      b.classes.split(' ').includes(category) &&
      normalize(b.title + ' ' + b.author + ' قراءة تحميل').includes(normalize(query)),
  )
  const size = 12,
    pages = Math.ceil(matches.length / size),
    visible = matches.slice((current - 1) * size, current * size)
  function go(p: number) {
    setPage(p)
    grid.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  return (
    <main id="main">
      <PageHead label="الكتب" title="الكتب الإسلامية" description="اقرأ الكتب أونلاين أو حمّلها بصيغة PDF." />
      <section className="section section--tight container books">
        <div className="books-controls LinksContainer">
          <div className="tabs" role="group" aria-label="تصنيفات الكتب">
            <button
              type="button"
              data-cat=".All"
              className={'tab link' + (category === 'All' ? ' active' : '')}
              aria-pressed={category === 'All'}
              onClick={() => {
                setPage(1)
                setCategory('All')
              }}
            >
              الكل
            </button>
            <button
              type="button"
              data-cat=".Spiritual"
              className={'tab link' + (category === 'Spiritual' ? ' active' : '')}
              aria-pressed={category === 'Spiritual'}
              onClick={() => {
                setPage(1)
                setCategory('Spiritual')
              }}
            >
              تنمية روحية
            </button>
            <button
              type="button"
              data-cat=".childern__muslim"
              className={'tab link' + (category === 'childern__muslim' ? ' active' : '')}
              aria-pressed={category === 'childern__muslim'}
              onClick={() => {
                setPage(1)
                setCategory('childern__muslim')
              }}
            >
              الطفل المسلم
            </button>
            <button
              type="button"
              data-cat=".doctrine"
              className={'tab link' + (category === 'doctrine' ? ' active' : '')}
              aria-pressed={category === 'doctrine'}
              onClick={() => {
                setPage(1)
                setCategory('doctrine')
              }}
            >
              العقيدة
            </button>
            <button
              type="button"
              data-cat=".Biography"
              className={'tab link' + (category === 'Biography' ? ' active' : '')}
              aria-pressed={category === 'Biography'}
              onClick={() => {
                setPage(1)
                setCategory('Biography')
              }}
            >
              السيرة النبوية
            </button>
          </div>
          <div className="toolbar" style={{ margin: '0' }}>
            <Search
              id="booksSearch"
              label="ابحث باسم الكتاب أو المؤلف"
              value={query}
              change={(q) => {
                setQuery(q)
                setPage(1)
              }}
            />
            <p className="toolbar__count" id="booksCount" aria-live="polite">
              {
                <>
                  <strong>{fmt(matches.length)}</strong> كتاب
                </>
              }
            </p>
          </div>
        </div>
        <div className="books-grid booksContainer" id="booksGrid" ref={grid}>
          {books.map((book) => (
            <article hidden={!visible.includes(book)} key={book.title} className={book.classes}>
              <div className="image book__cover">
                <img loading="lazy" decoding="async" src={book.image} alt={book.alt} />
              </div>
              <div className="book__body content">
                <h3 className="title">{book.title}</h3>
                <p className="author">{book.author}</p>
                <div className="buttons book__actions">
                  <a
                    className="Reading btn btn--sm"
                    target="_blank"
                    rel="noopener noreferrer"
                    href={book.links[0].href}
                    aria-label={book.links[0].label}
                  >
                    <i className="fa-solid fa-book-open" aria-hidden="true"></i> قراءة
                  </a>
                  <a
                    className="loading btn btn--secondary btn--sm"
                    target="_blank"
                    rel="noopener noreferrer"
                    download
                    href={book.links[1].href}
                    aria-label={book.links[1].label}
                  >
                    <i className="fa-solid fa-download" aria-hidden="true"></i> تحميل
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>
        <div className="empty" id="booksEmpty" hidden={matches.length > 0}>
          <i className="fa-solid fa-book" aria-hidden="true"></i>
          <h2>لا توجد كتب مطابقة</h2>
          <p>جرّب تغيير التصنيف أو كلمة البحث.</p>
        </div>
        <nav className="pagination" id="booksPagination" aria-label="صفحات الكتب" hidden={pages <= 1}>
          {pages > 1 && (
            <>
              <button
                type="button"
                aria-label="الصفحة السابقة"
                disabled={current === 1}
                onClick={() => go(current - 1)}
              >
                <i className="fa-solid fa-chevron-right" aria-hidden="true" />
              </button>
              {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
                <button
                  type="button"
                  key={p}
                  aria-current={p === current ? 'page' : undefined}
                  aria-label={'صفحة ' + fmt(p)}
                  onClick={() => go(p)}
                >
                  {fmt(p)}
                </button>
              ))}
              <button
                type="button"
                aria-label="الصفحة التالية"
                disabled={current === pages}
                onClick={() => go(current + 1)}
              >
                <i className="fa-solid fa-chevron-left" aria-hidden="true" />
              </button>
            </>
          )}
        </nav>
      </section>
    </main>
  )
}
