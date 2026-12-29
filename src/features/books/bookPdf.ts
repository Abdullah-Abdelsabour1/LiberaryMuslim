import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

GlobalWorkerOptions.workerSrc = workerUrl

export function openBookPdf(url: string, rangeChunkSize?: number) {
  return getDocument({ url, disableAutoFetch: true, disableStream: true, rangeChunkSize })
}
