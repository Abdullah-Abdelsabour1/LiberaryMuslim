import type { IncomingMessage, ServerResponse } from 'node:http'
import { handleYoutube } from '../server/youtubeService.js'

export default async function youtube(request: IncomingMessage, response: ServerResponse) {
  const url = new URL(request.url ?? '/api/youtube', 'http://localhost')
  const result = await handleYoutube(new Request(url, { method: request.method }))
  response.writeHead(result.status, Object.fromEntries(result.headers))
  response.end(await result.text())
}
