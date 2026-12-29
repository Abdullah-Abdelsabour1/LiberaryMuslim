import { chromium } from '@playwright/test'
import { writeFileSync, mkdirSync } from 'node:fs'
import routes from '../src/app/routes.json' with { type: 'json' }

const [previous = 'http://127.0.0.1:8100', candidate = 'http://127.0.0.1:8101', output = '../spa-visual'] =
  process.argv.slice(2)
mkdirSync(output, { recursive: true })
const mocks = {
  '/athkar/': 'athkar',
  'quran.yousefheiba.com/api/azkar': 'azkar-api',
  '/government/': 'government',
  '/timingsByCity': 'timings',
  '/ayah/': 'verse',
  '/surah/1': '1',
  '/surah': 'surah',
  '/Ibnkather/': 'Ibnkather',
  '/NameOfAllah/': 'NameOfAllah',
  '/reciters?': 'reader',
  '/suwar': 'suwar',
}
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--no-sandbox'] })
const results = []
async function capture(base, path, width) {
  const page = await browser.newPage({
    viewport: { width, height: 844 },
    timezoneId: 'Asia/Riyadh',
    reducedMotion: 'reduce',
  })
  await page.clock.setFixedTime(new Date('2026-12-23T10:05:05Z'))
  await page.route('https://**/*', (route) => {
    const key = Object.keys(mocks).find((k) => route.request().url().includes(k))
    return key
      ? route.fulfill({
          path: 'tests/fixtures/' + mocks[key] + '.json',
          contentType: 'application/json',
          headers: { 'access-control-allow-origin': '*' },
        })
      : route.abort()
  })
  try {
    await page.goto(base + path)
    await page.locator('#siteHeader').waitFor()
    await page.waitForLoadState('networkidle')
    await page.evaluate(async () => {
      await document.fonts.ready
      await Promise.all(
        Array.from(document.images, (image) => {
          image.loading = 'eager'
          return image.decode().catch(() => {})
        }),
      )
    })
    const stats = await page.evaluate(() => ({
      title: document.title,
      rtl: document.documentElement.dir === 'rtl',
      overflow: document.documentElement.scrollWidth - innerWidth,
      brokenImages: Array.from(document.images)
        .filter((i) => !i.naturalWidth)
        .map((i) => i.getAttribute('src')),
    }))
    return { png: await page.screenshot({ fullPage: true, animations: 'disabled' }), stats }
  } finally {
    await page.close()
  }
}
try {
  for (const [legacy, route] of Object.entries(routes)) {
    const query =
      legacy === 'moshaf_and_Tafsier' ? '?id=1' : ''
    for (const width of [390, 1440]) {
      const name = legacy + '-' + width
      const [old, next] = await Promise.all([
        capture(previous, '/' + legacy + '.html' + query, width),
        capture(candidate, route.url + query, width),
      ])
      const exact = old.png.equals(next.png)
      results.push({ name, exact, previous: old.stats, candidate: next.stats })
      if (!exact) {
        writeFileSync(output + '/' + name + '-before.png', old.png)
        writeFileSync(output + '/' + name + '-after.png', next.png)
      }
      console.log(name, exact ? 'exact' : 'different', next.stats.brokenImages)
    }
  }
} finally {
  await browser.close()
  writeFileSync(output + '/results.json', JSON.stringify(results, null, 2))
  console.log('Exact screenshots:', results.filter((r) => r.exact).length, '/', results.length)
}
