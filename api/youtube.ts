import { handleYoutube } from '../server/youtubeService.ts'

export function GET(request: Request) {
  return handleYoutube(request)
}
