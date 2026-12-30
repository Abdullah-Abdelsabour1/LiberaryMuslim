import type { IncomingMessage, ServerResponse } from 'node:http'
import { handleBooks } from '../server/booksService.js'

export default async function books(request: IncomingMessage, response: ServerResponse) {
  const url = new URL(request.url ?? '/api/books', 'http://localhost')
  const result = await handleBooks(new Request(url, { method: request.method }))
  response.writeHead(result.status, Object.fromEntries(result.headers))
  response.end(await result.text())
}
