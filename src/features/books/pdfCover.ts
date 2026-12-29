import { AnnotationMode, type RenderTask } from 'pdfjs-dist'
import { openBookPdf } from './bookPdf'

const cache = new Map<string, HTMLCanvasElement>()
const active = new Set<Promise<void>>()

async function renderFirstPage(url: string, cancellation: AbortSignal) {
  const signal = AbortSignal.any([cancellation, AbortSignal.timeout(25_000)])
  signal.throwIfAborted()
  const pdf = openBookPdf(url, 256 * 1024)
  let rendering: RenderTask | undefined
  let destruction: Promise<void> | undefined
  function dispose() {
    rendering?.cancel()
    destruction ??= pdf.destroy().catch(() => {})
    return destruction
  }
  signal.addEventListener('abort', dispose, { once: true })
  try {
    const document = await pdf.promise
    const page = await document.getPage(1)
    signal.throwIfAborted()
    const original = page.getViewport({ scale: 1 })
    const viewport = page.getViewport({ scale: 560 / Math.max(original.width, original.height) })
    const canvas = window.document.createElement('canvas')
    canvas.width = Math.ceil(viewport.width)
    canvas.height = Math.ceil(viewport.height)
    rendering = page.render({ canvas, viewport, annotationMode: AnnotationMode.DISABLE })
    await rendering.promise
    signal.throwIfAborted()
    return canvas
  } finally {
    signal.removeEventListener('abort', dispose)
    await dispose()
  }
}

export async function loadPdfCover(url: string, signal: AbortSignal) {
  while (active.size >= 3 && !cache.has(url)) {
    signal.throwIfAborted()
    await Promise.race(active)
  }
  signal.throwIfAborted()
  const saved = cache.get(url)
  if (saved) {
    cache.delete(url)
    cache.set(url, saved)
    return saved
  }

  const request = renderFirstPage(url, signal)
  const slot = request.then(
    () => {},
    () => {},
  )
  active.add(slot)
  try {
    const cover = await request
    const oldest = cache.keys().next().value
    if (cache.size >= 24 && oldest) cache.delete(oldest)
    cache.set(url, cover)
    return cover
  } finally {
    active.delete(slot)
  }
}
