import { handleBooks } from '../server/booksService.ts'

export function GET(request: Request) {
  return handleBooks(request)
}
