import { Link, useLocation, useParams, useSearchParams } from 'react-router'
import { PageHead } from '@/shared/PageHead'
import { BookCover, BookCoverSkeleton, BookDownload, BookError, BookPdfSkeleton, bookSource } from './BookUI'
import { bookCategories, bookIdSchema, type BookCategory } from './bookCatalog'
import { useBookDetails } from './useBooks'
import { lazy, Suspense } from 'react'

const PdfReader = lazy(() => import('./PdfReader'))

function LoadingBook() {
  return (
    <div className="book-detail card" role="status">
      <span className="sr-only">جارٍ تحميل تفاصيل الكتاب…</span>
      <BookCoverSkeleton />
      <div className="book-detail__body" aria-hidden="true">
        <span className="skeleton skeleton--line book-skeleton__title" />
        <span className="skeleton skeleton--line" />
        <span className="skeleton skeleton--line book-skeleton__meta" />
        <div className="book__actions book-skeleton__actions">
          <span className="skeleton" />
          <span className="skeleton" />
        </div>
      </div>
    </div>
  )
}

function LoadingReader() {
  return (
    <div className="book-pdf card" role="status">
      <span className="sr-only">جارٍ فتح الكتاب…</span>
      <BookPdfSkeleton />
    </div>
  )
}

export default function BookDetails() {
  const { id = '' } = useParams()
  const { state } = useLocation()
  const result = useBookDetails(id, true)
  const book = result.data
  const valid = bookIdSchema.safeParse(id).success
  const category = state?.category as BookCategory | undefined
  const categoryLabel =
    category && category !== 'All' && Object.hasOwn(bookCategories, category)
      ? bookCategories[category].label
      : null
  return (
    <main id="main">
      <PageHead label="الكتب" title={book?.title ?? 'تفاصيل الكتاب'} description={book?.author} />
      <section className="section section--tight container books">
        <Link className="btn btn--secondary btn--sm" to="/books">
          رجوع إلى الكتب
        </Link>
        {!valid && <p className="empty">هذا الكتاب غير متاح.</p>}
        {valid && (result.isPending || result.isFetching) && !book && <LoadingBook />}
        {result.isError && !result.isFetching && (
          <BookError error={result.error} retry={() => void result.refetch()} />
        )}
        {book && (
          <article className="book-detail card">
            <BookCover key={book.image} image={book.image} title={book.title} files={book.files} />
            <div className="book-detail__body">
              {categoryLabel && <p className="book__category">{categoryLabel}</p>}
              <h2>عن الكتاب</h2>
              <p>{book.description || 'لا يوجد وصف للكتاب لدى المصدر.'}</p>
              {book.files.length ? (
                <ul className="book-files" aria-label="ملفات الكتاب">
                  {book.files.map((file, i) => (
                    <li key={file.url}>
                      <div>
                        <strong>{file.label}</strong>
                        {file.size && <small dir="ltr">PDF · {file.size}</small>}
                      </div>
                      <div className="book-files__actions">
                        <Link
                          className="btn btn--sm"
                          to={'/books/' + id + '/read?file=' + (i + 1)}
                          state={state}
                        >
                          قراءة
                        </Link>
                        <BookDownload file={file} title={file.label} />
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="books-note">
                  لا يوفر المصدر ملفًا للقراءة داخل الموقع أو رابط تحميل لهذا الكتاب.
                </p>
              )}
              <p className="books-note">
                المصدر{' '}
                <a href={bookSource} target="_blank" rel="noopener noreferrer">
                  دار الإسلام
                </a>
              </p>
            </div>
          </article>
        )}
      </section>
    </main>
  )
}

export function BookReaderRoute() {
  const { id = '' } = useParams()
  const { state } = useLocation()
  const [params] = useSearchParams()
  const index = Number(params.get('file') ?? '1') - 1
  const result = useBookDetails(id)
  const book = result.data
  const file = Number.isInteger(index) && index >= 0 ? book?.files[index] : undefined
  const valid = bookIdSchema.safeParse(id).success
  return (
    <main id="main">
      <PageHead label="قارئ الكتب" title={book?.title ?? 'قارئ الكتب'} description={book?.author} />
      <section className="section section--tight container books">
        <div className="book-files__actions">
          <Link className="btn btn--secondary btn--sm" to={valid ? '/books/' + id : '/books'} state={state}>
            رجوع
          </Link>
          {file && (
            <a
              className="btn btn--secondary btn--sm"
              href={file.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              فتح الملف لدى المصدر
            </a>
          )}
          {file && <BookDownload key={file.url} file={file} title={file.label} />}
        </div>
        {valid && (result.isPending || result.isFetching) && !book && <LoadingReader />}
        {result.isError && !result.isFetching && (
          <BookError error={result.error} retry={() => void result.refetch()} />
        )}
        {(!valid || (book && !file)) && (
          <p className="empty">
            ملف القراءة غير متاح.{' '}
            <a href={bookSource} target="_blank" rel="noopener noreferrer">
              فتح دار الإسلام
            </a>
          </p>
        )}
        {file && (
          <Suspense fallback={<LoadingReader />}>
            <PdfReader key={file.url} url={file.url} />
          </Suspense>
        )}
      </section>
    </main>
  )
}
