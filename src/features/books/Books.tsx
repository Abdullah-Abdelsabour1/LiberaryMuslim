import { PageHead } from '@/shared/PageHead'
import { MediaCardSkeleton } from '@/shared/MediaCardSkeleton'
import { Search, fmt } from '@/shared/ui'
import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { BookCover, BookDownload, BookError, bookSource } from './BookUI'
import { bookCategories, type BookCategory } from './bookCatalog'
import { useBooks } from './useBooks'

const categories = Object.entries(bookCategories) as [BookCategory, (typeof bookCategories)[BookCategory]][]
const skeletons = [0, 1, 2, 3, 4, 5]

export default function Books() {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<BookCategory>('All')
  const [page, setPage] = useState(1)
  const grid = useRef<HTMLDivElement>(null)
  const result = useBooks(category, query, page)
  const pending = result.settling || result.isPending || (result.isFetching && !result.data)
  const items = pending ? [] : (result.data?.items ?? [])
  const pages = result.data?.pages ?? 0
  const firstPage = Math.max(1, page - 2)
  const pageButtons = Array.from(
    { length: Math.max(0, Math.min(pages - firstPage + 1, 5)) },
    (_, i) => firstPage + i,
  )
  const categoryLabel = category === 'All' ? undefined : bookCategories[category].label

  function go(index: number) {
    setPage(index)
    grid.current?.focus({ preventScroll: true })
    grid.current?.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      block: 'start',
    })
  }

  return (
    <main id="main">
      <PageHead
        label="الكتب"
        title="الكتب الإسلامية"
        description="تصفّح مكتبة دار الإسلام واقرأ الكتب المتاحة داخل الموقع."
      />
      <section className="section section--tight container books">
        <div className="books-controls LinksContainer">
          <div className="tabs" role="group" aria-label="تصنيفات الكتب">
            {categories.map(([key, { label }]) => (
              <button
                key={key}
                type="button"
                className="tab link"
                aria-pressed={category === key}
                onClick={() => {
                  setPage(1)
                  setCategory(key)
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="toolbar books-toolbar">
            <Search
              id="booksSearch"
              label="ابحث باسم الكتاب أو المؤلف"
              value={query}
              change={(value) => {
                setQuery(value.slice(0, 100))
                setPage(1)
              }}
            />
            <p className="toolbar__count" id="booksCount" aria-live="polite">
              <strong>{pending ? '…' : fmt(items.length)}</strong> كتاب في هذه الصفحة
            </p>
          </div>
          {query.trim() && (
            <p className="books-note">البحث يطابق الأسماء في الدفعة الحالية. تصفّح الصفحات لمتابعة البحث.</p>
          )}
        </div>
        {pending && (
          <p className="sr-only" role="status">
            جارٍ تحميل الكتب…
          </p>
        )}
        <div
          className="books-grid booksContainer"
          id="booksGrid"
          ref={grid}
          tabIndex={-1}
          role="region"
          aria-label="نتائج الكتب"
          aria-busy={pending}
        >
          {pending && skeletons.map((item) => <MediaCardSkeleton className="book-skeleton" key={item} />)}
          {items.map((book) => {
            const file = book.files[0]
            return (
              <article key={book.id} className="box-content book card">
                <BookCover key={book.image} image={book.image} title={book.title} files={book.files} />
                <div className="book__body content">
                  {categoryLabel && <p className="book__category">{categoryLabel}</p>}
                  <h3 className="title">
                    <Link to={'/books/' + book.id} state={{ category }}>
                      {book.title}
                    </Link>
                  </h3>
                  {book.author && <p className="author">{book.author}</p>}
                  {!book.author && book.description && (
                    <p className="book__summary">
                      {book.description.slice(0, 145)}
                      {book.description.length > 145 && '…'}
                    </p>
                  )}
                  <div className="buttons book__actions">
                    <Link
                      className="Reading btn btn--sm"
                      to={file ? '/books/' + book.id + '/read' : '/books/' + book.id}
                      state={{ category }}
                    >
                      <i className="fa-solid fa-book-open" aria-hidden="true" /> {file ? 'قراءة' : 'التفاصيل'}
                    </Link>
                    {file &&
                      (book.files.length === 1 ? (
                        <BookDownload file={file} title={book.title} />
                      ) : (
                        <Link
                          className="btn btn--secondary btn--sm"
                          to={'/books/' + book.id}
                          state={{ category }}
                        >
                          ملفات التحميل
                        </Link>
                      ))}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
        {!pending && result.isError && <BookError error={result.error} retry={() => void result.refetch()} />}
        {!pending && !result.isError && !items.length && (
          <div className="empty" id="booksEmpty">
            <i className="fa-solid fa-book" aria-hidden="true" />
            <h2>لا توجد كتب مطابقة في هذه الصفحة</h2>
            <p>
              {page < pages ? 'جرّب الصفحة التالية أو غيّر كلمة البحث.' : 'جرّب تغيير التصنيف أو كلمة البحث.'}
            </p>
          </div>
        )}
        {pages > 1 && (
          <nav className="pagination" id="booksPagination" aria-label="صفحات الكتب">
            <button
              type="button"
              aria-label="الصفحة السابقة"
              disabled={pending || page === 1}
              onClick={() => go(page - 1)}
            >
              <i className="fa-solid fa-chevron-right" aria-hidden="true" />
            </button>
            {pageButtons.map((item) => (
              <button
                type="button"
                key={item}
                aria-current={item === page ? 'page' : undefined}
                aria-label={'صفحة ' + fmt(item)}
                disabled={pending}
                onClick={() => go(item)}
              >
                {fmt(item)}
              </button>
            ))}
            <button
              type="button"
              aria-label="الصفحة التالية"
              disabled={pending || page >= pages}
              onClick={() => go(page + 1)}
            >
              <i className="fa-solid fa-chevron-left" aria-hidden="true" />
            </button>
          </nav>
        )}
        <p className="books-note books-source">
          المصدر{' '}
          <a href={bookSource} target="_blank" rel="noopener noreferrer">
            دار الإسلام
          </a>
        </p>
      </section>
    </main>
  )
}
