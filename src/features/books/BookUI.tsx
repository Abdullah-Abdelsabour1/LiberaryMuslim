import { useEffect, useRef, useState } from 'react'
import type { Book } from './bookCatalog'
import { BooksApiError } from './useBooks'

export const bookSource = 'https://islamhouse.com/ar/books/'

export function BookCoverSkeleton() {
  return (
    <div className="book__cover" aria-hidden="true">
      <span className="book__cover-loading skeleton" />
    </div>
  )
}

function CoverUnavailable({ alt }: { alt: string }) {
  return (
    <span
      className="book__cover-fallback"
      role="img"
      aria-label={alt}
      aria-description="صورة الغلاف غير متاحة"
    >
      <i className="fa-solid fa-book" aria-hidden="true" />
    </span>
  )
}

function PdfBookCover({ url, alt }: { url: string; alt: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const controller = new AbortController()
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        observer.disconnect()
        void import('./pdfCover')
          .then(({ loadPdfCover }) => loadPdfCover(url, controller.signal))
          .then((cover) => {
            controller.signal.throwIfAborted()
            canvas.width = cover.width
            canvas.height = cover.height
            const context = canvas.getContext('2d')
            if (!context) throw new Error('Canvas unavailable')
            context.drawImage(cover, 0, 0)
            setState('ready')
          })
          .catch(() => {
            if (!controller.signal.aborted) setState('error')
          })
      },
      { rootMargin: '120px' },
    )
    observer.observe(canvas)
    return () => {
      observer.disconnect()
      controller.abort()
    }
  }, [url])

  return (
    <div className="image book__cover" aria-busy={state === 'loading'}>
      {state === 'loading' && <span className="book__cover-loading skeleton" aria-hidden="true" />}
      {state === 'error' ? (
        <CoverUnavailable alt={alt} />
      ) : (
        <canvas
          ref={canvasRef}
          className={state === 'loading' ? 'book__cover-image--pending' : undefined}
          role="img"
          aria-label={alt}
          aria-description="معاينة الصفحة الأولى من ملف PDF"
        />
      )}
    </div>
  )
}

export function BookCover({ image, title, files }: Pick<Book, 'image' | 'title' | 'files'>) {
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const alt = 'غلاف كتاب ' + title
  if (!image || state === 'error') {
    const file = files[0]
    return file ? (
      <PdfBookCover key={file.url} url={file.url} alt={alt} />
    ) : (
      <div className="image book__cover">
        <CoverUnavailable alt={alt} />
      </div>
    )
  }
  return (
    <div className="image book__cover" aria-busy={state === 'loading'}>
      {state === 'loading' && <span className="book__cover-loading skeleton" aria-hidden="true" />}
      <img
        className={state === 'loading' ? 'book__cover-image--pending' : undefined}
        loading="lazy"
        decoding="async"
        src={image}
        alt={alt}
        onLoad={() => setState('ready')}
        onError={() => setState('error')}
      />
    </div>
  )
}

export function BookPdfSkeleton() {
  return (
    <div className="book-pdf__placeholder" aria-hidden="true">
      <span className="skeleton skeleton--line" />
      <span className="skeleton skeleton--line" />
      <span className="skeleton skeleton--line" />
      <span className="skeleton skeleton--line" />
    </div>
  )
}

export function BookError({ error, retry }: { error: unknown; retry: () => void }) {
  const status = error instanceof BooksApiError ? error.status : undefined
  const reason = error instanceof BooksApiError ? error.reason : undefined
  const missing = status === 404 && reason === 'notFound'
  return (
    <div className="empty empty--error" role="status">
      <p>
        {status === 429
          ? 'بلغت خدمة الكتب حد الطلبات. حاول مرة أخرى بعد قليل.'
          : missing
            ? 'هذا الكتاب غير متاح حاليًا.'
            : reason === 'apiUnavailable'
              ? 'خدمة الكتب غير متاحة على خادم الموقع حاليًا.'
              : 'تعذّر الاتصال بمصدر الكتب.'}
      </p>
      {!missing && (
        <button type="button" className="btn btn--secondary" onClick={retry}>
          إعادة المحاولة
        </button>
      )}
    </div>
  )
}

export function BookDownload({ file, title }: { file: Book['files'][number]; title: string }) {
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle')
  const active = useRef<AbortController | null>(null)
  useEffect(() => () => active.current?.abort(), [])

  async function download() {
    if (active.current) return
    const controller = new AbortController()
    active.current = controller
    setState('loading')
    try {
      const response = await fetch(file.url, {
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(60_000)]),
      })
      if (!response.ok || !response.headers.get('content-type')?.includes('application/pdf')) {
        throw new Error('Invalid PDF')
      }
      const blob = await response.blob()
      controller.signal.throwIfAborted()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download =
        title
          .replace(/[\\/:*?"<>|]/g, ' ')
          .trim()
          .slice(0, 160) + '.pdf'
      document.body.append(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
      setState('idle')
    } catch {
      if (!controller.signal.aborted) setState('error')
    } finally {
      active.current = null
    }
  }

  return (
    <>
      <button
        type="button"
        className="btn btn--secondary btn--sm"
        disabled={state === 'loading'}
        onClick={() => void download()}
      >
        <i className="fa-solid fa-download" aria-hidden="true" />
        {state === 'loading' ? 'جارٍ التحميل…' : 'تحميل'}
      </button>
      {state === 'error' && (
        <a
          className="book__download-error"
          href={file.url}
          target="_blank"
          rel="noopener noreferrer"
          role="status"
        >
          تعذّر التحميل. افتح الملف من المصدر
        </a>
      )}
    </>
  )
}
