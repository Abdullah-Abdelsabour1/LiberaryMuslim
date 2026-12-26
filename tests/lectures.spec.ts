import { legacyById } from '../src/features/lectures/catalog'
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import type { Lecture } from '../src/features/lectures/model'

const first: Lecture = {
  id: 'youtube-abcdefghijk',
  mediaType: 'video',
  title: 'درس التفسير الأول',
  speaker: 'محاضر الاختبار',
  speakerId: 'speaker',
  description: 'وصف الاختبار',
  thumbnail: 'https://i.ytimg.com/vi/abcdefghijk/mqdefault.jpg',
  durationSeconds: 240,
  publishedAt: '2024-01-01T00:00:00Z',
  sourceName: 'YouTube',
  sourceUrl: 'https://www.youtube.com/watch?v=abcdefghijk',
  playbackReference: 'abcdefghijk',
  categories: ['tafsir'],
  seriesIds: [],
  availability: 'available',
  checkedAt: null,
}
const second: Lecture = {
  ...first,
  id: 'youtube-lmnopqrstuv',
  title: 'درس التفسير الثاني',
  thumbnail: null,
  playbackReference: 'lmnopqrstuv',
  sourceUrl: 'https://www.youtube.com/watch?v=lmnopqrstuv',
}
const audio = { ...first, id: 'islamhouse-12-34', mediaType: 'audio', title: 'محاضرة صوتية قديمة' }
const pixel = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64')

test.beforeEach(async ({ page }) => {
  await page.route('**/lecture-data/**', async (route) => {
    const file = new URL(route.request().url()).pathname.split('/').at(-1)
    if (route.request().url().includes('/categories/')) {
      const url = new URL(route.request().url())
      const offset = Number(file?.split('.')[0])
      const feed = url.pathname.includes('/all/') ? [first, second, ...legacyById.values()] : url.pathname.includes('/fiqh/') ? [] : [first, second]
      const items = feed.slice(offset, offset + 12)
      return route.fulfill({
        json: { generatedAt: new Date().toISOString(), data: { items, nextPageToken: offset + 12 < feed.length ? offset + 12 : null } },
      })
    }
    const data =
      file === 'index.json'
        ? [first, second, first, audio]
        : file === first.id + '.json'
          ? first
          : file === second.id + '.json'
            ? second
            : null
    if (!data) return route.fulfill({ status: 404 })
    return route.fulfill({ json: { generatedAt: new Date().toISOString(), data } })
  })
  await page.route('https://i.ytimg.com/**', (route) =>
    route.fulfill({ body: pixel, contentType: 'image/gif' }),
  )
  await page.route('https://www.youtube.com/iframe_api', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: "window.YT={Player:class { constructor(mount, config) { this.config=config; this.time=config.playerVars.start || 0; this.frame=document.createElement('iframe'); mount.replaceWith(this.frame); window.testPlayer=this; queueMicrotask(()=>config.events.onReady({target:this})); } getIframe(){return this.frame} getCurrentTime(){return this.time} getDuration(){return 240} seekTo(time){this.time=time} destroy(){this.frame.remove();window.testDestroyed=true} }};window.onYouTubeIframeAPIReady();",
    }),
  )
})

test('video library filters, opens the entire card and fits desktop and mobile', async ({ page }) => {
  await page.setViewportSize({ width: 380, height: 850 })
  const requests: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('lecture-data') || request.url().includes('iframe_api'))
      requests.push(request.url().split('/').at(-1) ?? '')
  })
  await page.goto('/lectures')
  await expect(page.getByRole('heading', { name: 'المحاضرات الدينية' })).toBeVisible()
  const nav = page.getByRole('navigation', { name: 'تنقل المحاضرات' })
  await expect(nav.getByRole('link')).toHaveText(['أكمل المشاهدة', 'المحفوظات'])
  const results = page.getByRole('region', { name: 'مكتبة الفيديوهات' })
  await expect(page.locator('.page-head h1')).toHaveText('المحاضرات الدينية')
  await expect(results.locator('img').first()).toHaveAttribute('src', first.thumbnail!)
  await expect(results.getByRole('article')).toHaveCount(12)
  await expect(results.locator('article img').first()).toHaveAttribute('loading', 'lazy')
  await expect(page.locator('main iframe, main audio')).toHaveCount(0)
  expect(requests).toEqual(['0.json'])
  await expect(results.getByText(audio.title)).toHaveCount(0)
  const documents: string[] = []
  page.on('request', (request) => {
    if (request.isNavigationRequest()) documents.push(request.url())
  })
  await results.getByRole('button', { name: 'عرض المزيد' }).click()
  await expect(results.getByRole('article')).toHaveCount(24)
  expect(requests).toContain('12.json')
  await results.getByRole('button', { name: 'الفقه', exact: true }).click()
  await expect(results.getByText(/لا توجد محاضرات مطابقة/)).toBeVisible()
  await results.getByRole('button', { name: 'التفسير', exact: true }).click()
  await expect(page).toHaveURL(/\/lectures\?category=tafsir$/)
  await expect(results.getByRole('button', { name: 'التفسير', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.getByRole('searchbox').fill('محاضر الاختبار')
  await expect(results.getByRole('article')).toHaveCount(2)
  await page.getByRole('searchbox').fill('غير موجود')
  await expect(results.getByText(/لا توجد محاضرات مطابقة/)).toBeVisible()
  await page.getByRole('searchbox').fill('محاضر الاختبار')
  expect(documents).toEqual([])
  const main = page.locator('main')
  for (const width of [380, 1280]) {
    await page.setViewportSize({ width, height: 850 })
    expect(await page.locator('html').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
    await expect(main.getByRole('link', { name: first.title })).toHaveCSS('text-decoration-line', 'none')
    const violations = (
      await new AxeBuilder({ page }).include('main').withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
    ).violations
    expect(violations).toEqual([])
  }
  const card = results.getByRole('article').filter({ hasText: second.title })
  await card.locator('summary').focus()
  await page.keyboard.press('Enter')
  await expect(card.getByRole('button', { name: 'المفضلة', exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(card.getByRole('button', { name: 'المفضلة', exact: true })).toBeHidden()
  const poster = card.locator('img')
  await poster.scrollIntoViewIfNeeded()
  const bounds = await poster.boundingBox()
  expect(bounds).not.toBeNull()
  if (bounds) await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)
  await expect(page).toHaveURL(new RegExp('/lectures/watch/' + second.id + '$'))
  await page.goto('/lectures/series/old')
  await expect(page).toHaveURL(/\/lectures$/)
})

test('official SDK integration, saved lists, notes, continue watching and errors', async ({ page }) => {
  await page.goto('/lectures/watch/' + first.id)
  const main = page.locator('main')
  await expect(main.getByRole('heading', { name: first.title })).toBeVisible()
  await expect(main.locator('iframe')).toHaveCount(0)
  await expect(main.getByRole('link', { name: second.title })).toBeVisible()
  await expect(main.getByRole('button', { name: 'ملاحظاتي' })).toHaveAttribute('aria-expanded', 'false')
  await main.locator('summary').first().click()
  await main.getByRole('button', { name: 'المفضلة', exact: true }).click()
  await main.getByRole('button', { name: 'شاهد لاحقًا', exact: true }).click()
  await main.getByRole('button', { name: 'تحميل المشغّل' }).click()
  await expect(main.locator('iframe[title*="YouTube"]')).toBeVisible()
  await page.evaluate(() => {
    const player = Reflect.get(window, 'testPlayer')
    player.time = 30
    player.config.events.onStateChange({ target: player, data: 1 })
    player.config.events.onStateChange({ target: player, data: 2 })
  })
  await main.getByRole('button', { name: 'ملاحظاتي' }).click()
  await main.getByLabel('ملاحظة جديدة').fill('ملاحظة شخصية <strong>كنص</strong>')
  await main.getByRole('button', { name: 'إضافة ملاحظة' }).click()
  await expect(main.getByLabel('نص الملاحظة')).toHaveValue('ملاحظة شخصية <strong>كنص</strong>')
  const download = page.waitForEvent('download')
  await main.getByRole('button', { name: 'تصدير الملاحظات (TXT)' }).click()
  expect((await download).suggestedFilename()).toBe('lecture-notes.txt')
  await page.evaluate(() => Reflect.get(window, 'testPlayer').config.events.onError({ data: 101 }))
  await expect(main.getByRole('alert')).toContainText('لا يسمح المصدر بتضمين هذا الفيديو.')
  await expect.poll(() => page.evaluate(() => Reflect.get(window, 'testDestroyed'))).toBe(true)

  await main.getByRole('link', { name: 'المحفوظات' }).click()
  await expect(main.getByRole('link', { name: first.title })).toBeVisible()
  await main.getByRole('button', { name: 'شاهد لاحقًا' }).click()
  await expect(page).toHaveURL(/\/lectures\/saved\?list=later$/)
  await expect(main.getByRole('link', { name: first.title })).toBeVisible()
  await main.getByRole('link', { name: 'أكمل المشاهدة' }).click()
  await expect(main.getByRole('progressbar')).toHaveAttribute('value', '30')
  await expect(main.getByText('3:30')).toBeVisible()
  await main.getByRole('link', { name: 'استكمال المشاهدة' }).click()
  await expect(main.locator('iframe[title*="YouTube"]')).toBeVisible()
  expect(await page.evaluate(() => Reflect.get(window, 'testPlayer').config.playerVars.start)).toBe(30)
  await main.getByRole('button', { name: 'ملاحظاتي' }).click()
  await expect(main.getByLabel('نص الملاحظة')).toHaveValue('ملاحظة شخصية <strong>كنص</strong>')
  await main.getByRole('link', { name: 'أكمل المشاهدة' }).click()
  await main.getByRole('button', { name: /إزالة .* من المتابعة/ }).click()
  await expect(main.getByText(/لا توجد محاضرات بدأت مشاهدتها/)).toBeVisible()
})
