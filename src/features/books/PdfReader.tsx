import { useEffect, useRef, useState } from 'react'
import { AnnotationMode, TextLayer, type PDFDocumentProxy, type RenderTask } from 'pdfjs-dist'
import { fmt } from '@/shared/ui'
import { BookPdfSkeleton } from './BookUI'
import { openBookPdf } from './bookPdf'

export default function PdfReader({ url }: { url: string }) {
  const container = useRef<HTMLElement>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [document, setDocument] = useState<PDFDocumentProxy | null>(null)
  const [page, setPage] = useState(1)
  const [zoom, setZoom] = useState(100)
  const [retry, setRetry] = useState(0)
  const [state, setState] = useState<'loading' | 'rendering' | 'ready' | 'error'>('loading')
  const [fullscreen, setFullscreen] = useState(false)
  const pending = state === 'loading' || state === 'rendering'

  useEffect(() => {
    const target = viewport.current
    if (!target) return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)))
    observer.observe(target)
    const onFullscreen = () => setFullscreen(window.document.fullscreenElement === container.current)
    window.document.addEventListener('fullscreenchange', onFullscreen)
    return () => {
      observer.disconnect()
      window.document.removeEventListener('fullscreenchange', onFullscreen)
    }
  }, [])

  useEffect(() => {
    let current = true
    const loading = openBookPdf(url)
    const timeout = window.setTimeout(() => {
      if (!current) return
      current = false
      setState('error')
      void loading.destroy().catch(() => {})
    }, 25000)
    void loading.promise
      .then((loaded) => {
        if (current) setDocument(loaded)
      })
      .catch(() => {
        if (current) setState('error')
      })
      .finally(() => window.clearTimeout(timeout))
    return () => {
      current = false
      window.clearTimeout(timeout)
      void loading.destroy().catch(() => {})
    }
  }, [url, retry])

  useEffect(() => {
    const target = viewport.current
    if (!document || !width || !target) return
    let current = true
    let rendering: RenderTask | undefined
    let text: TextLayer | undefined
    const timeout = window.setTimeout(() => {
      if (!current) return
      setState('error')
      current = false
      rendering?.cancel()
      text?.cancel()
    }, 25000)
    void document
      .getPage(page)
      .then(async (pdfPage) => {
        if (!current) return
        const base = pdfPage.getViewport({ scale: 1 })
        const view = pdfPage.getViewport({ scale: (Math.min(width, 920) / base.width) * (zoom / 100) })
        const density = Math.min(window.devicePixelRatio || 1, 2, 4096 / Math.max(view.width, view.height))
        const sheet = window.document.createElement('div')
        sheet.className = 'book-pdf__sheet'
        sheet.style.width = view.width + 'px'
        sheet.style.height = view.height + 'px'
        sheet.style.setProperty('--total-scale-factor', String(view.scale * pdfPage.userUnit))
        const canvas = window.document.createElement('canvas')
        canvas.setAttribute('aria-hidden', 'true')
        canvas.width = Math.ceil(view.width * density)
        canvas.height = Math.ceil(view.height * density)
        const overlay = window.document.createElement('div')
        overlay.className = 'textLayer'
        sheet.append(canvas, overlay)
        rendering = pdfPage.render({
          canvas,
          viewport: view,
          annotationMode: AnnotationMode.DISABLE,
          transform: [density, 0, 0, density, 0, 0],
        })
        await rendering.promise
        if (!current) return
        target.replaceChildren(sheet)
        setState('ready')
        text = new TextLayer({
          viewport: view,
          container: overlay,
          textContentSource: pdfPage.streamTextContent(),
        })
        await text.render().catch(() => {})
      })
      .catch(() => {
        if (current) setState('error')
      })
      .finally(() => window.clearTimeout(timeout))
    return () => {
      current = false
      window.clearTimeout(timeout)
      rendering?.cancel()
      text?.cancel()
    }
  }, [document, page, width, zoom])

  function changePage(next: number) {
    if (document && next >= 1 && next <= document.numPages && next !== page) {
      setState('rendering')
      setPage(next)
    }
  }

  function resize(delta: number) {
    setState('rendering')
    setZoom((value) => value + delta)
  }

  return (
    <section className="book-pdf card" ref={container} aria-label="قارئ PDF">
      {document && state !== 'error' && (
        <div className="book-pdf__controls">
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            disabled={page === 1}
            onClick={() => changePage(page - 1)}
          >
            السابقة
          </button>
          <output aria-live="polite">
            {fmt(page)} / {fmt(document.numPages)}
          </output>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            disabled={page === document.numPages}
            onClick={() => changePage(page + 1)}
          >
            التالية
          </button>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            aria-label="تصغير"
            disabled={zoom <= 75}
            onClick={() => resize(-25)}
          >
            −
          </button>
          <output aria-label="مستوى التكبير">{fmt(zoom)}٪</output>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            aria-label="تكبير"
            disabled={zoom >= 200}
            onClick={() => resize(25)}
          >
            +
          </button>
          {window.document.fullscreenEnabled && (
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={() => {
                if (fullscreen) void window.document.exitFullscreen().catch(() => {})
                else void container.current?.requestFullscreen().catch(() => {})
              }}
            >
              {fullscreen ? 'إنهاء ملء الشاشة' : 'ملء الشاشة'}
            </button>
          )}
        </div>
      )}
      <div className="book-pdf__stage" hidden={state === 'error'}>
        <div
          className="book-pdf__viewport"
          ref={viewport}
          aria-busy={pending}
          aria-label={'صفحة ' + fmt(page)}
        />
        {pending && (
          <div className="book-pdf__loading" role="status">
            <span className="sr-only">{state === 'loading' ? 'جارٍ فتح الكتاب…' : 'جارٍ عرض الصفحة…'}</span>
            <BookPdfSkeleton />
          </div>
        )}
      </div>
      {state === 'error' && (
        <div className="empty empty--error" role="status">
          <p>تعذّر عرض ملف PDF داخل الموقع.</p>
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => {
              viewport.current?.replaceChildren()
              setDocument(null)
              setPage(1)
              setState('loading')
              setRetry((value) => value + 1)
            }}
          >
            إعادة المحاولة
          </button>
        </div>
      )}
    </section>
  )
}
