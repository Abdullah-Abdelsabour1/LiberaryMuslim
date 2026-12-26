import { chromium } from '@playwright/test'
import fs from 'node:fs'
const [base, dir, reference = '../orig'] = process.argv.slice(2)
fs.mkdirSync(dir, { recursive: true })
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM,
  args: ['--no-sandbox'],
})
let files = fs.readdirSync(reference).filter((f) => f.endsWith('.html')),
  queue = [...files]
async function run() {
  while (queue.length) {
    const f = queue.shift()
    const p = await b.newPage({
      reducedMotion: 'reduce',
      timezoneId: 'Asia/Riyadh',
      viewport: { width: 390, height: 844 },
    })
    await p.clock.setFixedTime(new Date('2026-12-23T10:05:05Z'))
    await p.addInitScript(() => {
      window.metrics = { cls: 0 }
      for (const type of ['largest-contentful-paint', 'layout-shift'])
        new PerformanceObserver((l) =>
          l.getEntries().forEach((e) => {
            if (e.entryType === 'layout-shift') {
              if (!e.hadRecentInput) window.metrics.cls += e.value
            } else window.metrics.lcp = e.startTime
          }),
        ).observe({ type, buffered: true })
    })
    p.on('pageerror', (e) => console.log(f, e.message))
    p.on('console', (m) => {
      if (m.type() === 'error' && !m.text().includes('Failed to load')) console.log(f, m.text().slice(0, 300))
    })
    await p.route('**/*', (r) => {
      const u = r.request().url()
      if (u.includes('font-awesome/6.4.2/'))
        return r.fulfill({
          path: 'node_modules/@fortawesome/fontawesome-free/' + u.split('6.4.2/')[1],
          headers: { 'access-control-allow-origin': '*' },
        })
      if (u.includes('hadith.json')) return r.fulfill({ status: 404 })
      return u.startsWith(base) ? r.continue() : r.abort()
    })
    await p.goto(base + '/' + f)
    await p.evaluate(async () => {
      await Promise.all(
        Array.from(document.images, (im) => {
          im.loading = 'eager'
          return im.decode().catch(() => {})
        }),
      )
    })
    await p.waitForTimeout(f === 'prayerTiming.html' ? 1250 : 450)
    await p.evaluate(() => document.fonts.ready)
    console.log(
      f,
      await p.evaluate(() => ({
        ...window.metrics,

        overflow: document.documentElement.scrollWidth - innerWidth,
      })),
    )
    const snap = async (name) => {
      await p.evaluate(() => document.fonts.ready)
      await p.screenshot({
        path: dir + '/' + f + '-' + name + '.png',
        animations: 'disabled',
        fullPage: true,
      })
    }
    for (const width of [320, 375, 390, 414, 768, 1024, 1280, 1440, 1920]) {
      await p.setViewportSize({ width, height: 844 })
      await p.mouse.move(1, 1)
      await p.waitForTimeout(140)
      await snap(width)
      if (width === 390 || width === 1280) {
        if (f === 'index.html') {
          await p.locator('[data-drawer-open]:visible').first().click()
          await p.waitForTimeout(120)
          await snap(width + 'menu')
          await p.keyboard.press('Escape')
        }
        if (f === 'tasbih.html') {
          await p.locator('#tsManage').click()
          await snap(width + 'modal')
          await p.keyboard.press('Escape')
        }
        if (await p.locator('main input[type=search]').count()) {
          const s = p.locator('main input[type=search]')
          await s.fill('الله')
          await p.waitForTimeout(200)
          await snap(width + 'search')
          await s.fill('')
          await s.blur()
          await p.evaluate(() => scrollTo(0, 0))
        }
      }
    }
    await p.close()
  }
}
await Promise.all([run(), run(), run()])
await b.close()
