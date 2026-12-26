import { existsSync } from 'node:fs'
import { defineConfig } from 'vitest/config'
import { resolve } from 'node:path'
export default defineConfig({
  base: '/',
  appType: 'spa',
  define: {
    'import.meta.env.VITE_HAS_HADITH': JSON.stringify(
      existsSync('public/Json_file/hadith.json') ? 'yes' : 'no',
    ),
  },
  resolve: { alias: { '@': resolve('src') } },
  test: { environment: 'jsdom', include: ['tests/**/*.test.tsx'] },
})
