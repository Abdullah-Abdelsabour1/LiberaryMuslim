import { existsSync } from 'node:fs'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vitest/config'
import { loadEnv, type Connect } from 'vite'
import { resolve } from 'node:path'
import { handleYoutube } from './server/youtubeService.ts'
import books from './api/books.ts'

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), 'YOUTUBE_'), ...process.env }
  const apiMiddleware: Connect.NextHandleFunction = async (req, res, next) => {
    const url = new URL(req.url ?? '/', 'http://localhost')
    if (url.pathname !== '/api/youtube' && url.pathname !== '/api/books') return next()
    try {
      if (url.pathname === '/api/books') return await books(req, res)
      const request = new Request(url, { method: req.method })
      const response = await handleYoutube(request, env)
      res.writeHead(response.status, Object.fromEntries(response.headers))
      res.end(await response.text())
    } catch (error) {
      next(error)
    }
  }
  return {
    base: '/',
    appType: 'spa',
    plugins: [
      tailwindcss(),
      {
        name: 'library-api',
        configureServer(server) {
          server.middlewares.use(apiMiddleware)
        },
        configurePreviewServer(server) {
          server.middlewares.use(apiMiddleware)
        },
      },
    ],
    define: {
      'import.meta.env.VITE_HAS_HADITH': JSON.stringify(
        existsSync('public/Json_file/hadith.json') ? 'yes' : 'no',
      ),
    },
    resolve: { alias: { '@': resolve('src') } },
    test: { environment: 'jsdom', include: ['tests/**/*.test.tsx'] },
  }
})
