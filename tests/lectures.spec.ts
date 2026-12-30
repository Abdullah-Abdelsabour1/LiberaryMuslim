import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import type { Lecture } from '../src/features/lectures/model'

const first: Lecture = {
  id: 'abcdefghijk',
  title: 'درس التفسير الأول',
  description: 'وصف الاختبار',
  thumbnail: 'https://i.ytimg.com/vi/abcdefghijk/mqdefault.jpg',
  durationSeconds: 240,
  sourceName: 'YouTube',
  sourceUrl: 'https://www.youtube.com/watch?v=abcdefghijk',
  availability: 'available',
}
const second: Lecture = {
  ...first,
  id: 'lmnopqrstuv',
  title: 'درس التفسير الثاني',
  thumbnail: 'https://i.ytimg.com/vi/lmnopqrstuv/mqdefault.jpg',
  sourceUrl: 'https://www.youtube.com/watch?v=lmnopqrstuv',
}
const pixel = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64')

test.beforeEach(async ({ page }) => {
  await page.route('**/api/youtube?**', async (route) => {
    const { searchParams: params } = new URL(route.request().url())
    const mode = params.get('mode')
    if (mode === 'video') {
      const item = [first, second].find((video) => video.id === params.get('id'))
      return item
        ? route.fulfill({ json: item })
        : route.fulfill({ status: 404, json: { error: 'unavailable' } })
    }
    if (mode === 'videos')
      return route.fulfill({
        json: [first, second].filter((video) => params.get('id')?.split(',').includes(video.id)),
      })
    const items = params.get('q') === 'غير موجود' ? [] : params.get('pageToken') ? [second] : [first]
    return route.fulfill({ json: { items, nextPageToken: items[0] === first ? 'next' : null } })
  })
  await page.route('https://i.ytimg.com/**', (route) =>
    route.fulfill({ body: pixel, contentType: 'image/gif' }),
  )
  await page.route('https://www.youtube.com/embed/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<button>Play</button>' }),
  )
  await page.route('https://www.youtube.com/iframe_api', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `
        window.YT = {
          Player: class {
            constructor(frame, config) {
              this.frame = frame
              this.config = config
              this.time = Number(new URL(frame.src).searchParams.get('start'))
              window.testPlayer = this
              queueMicrotask(() => config.events.onReady({ target: this }))
            }
            getCurrentTime() { return this.time }
            getDuration() { return 240 }
            seekTo(time) { this.time = time }
            destroy() { this.frame.remove(); window.testDestroyed = true }
          }
        }
        window.onYouTubeIframeAPIReady()
      `,
    }),
  )
})

test('video library filters, opens the entire card and fits desktop and mobile', async ({ page }) => {
  await page.setViewportSize({ width: 380, height: 850 })
  await page.goto('/lectures')
  await expect(page.getByRole('heading', { name: 'المحاضرات' })).toBeVisible()
  const nav = page.getByRole('navigation', { name: 'تنقل المحاضرات' })
  await expect(nav.getByRole('link')).toHaveText(['أكمل المشاهدة', 'المحفوظات'])
  const results = page.getByRole('region', { name: 'مكتبة الفيديوهات' })
  await expect(page.locator('.page-head h1')).toHaveText('المحاضرات')
  await expect(results.locator('img').first()).toHaveAttribute('src', first.thumbnail!)
  await expect(results.getByRole('article')).toHaveCount(1)
  await expect(results.locator('article img').first()).toHaveAttribute('loading', 'lazy')
  await expect(page.locator('main iframe, main audio')).toHaveCount(0)
  const documents: string[] = []
  page.on('request', (request) => {
    if (request.isNavigationRequest()) documents.push(request.url())
  })
  await results.getByRole('button', { name: 'عرض المزيد' }).click()
  await expect(results.getByRole('article')).toHaveCount(2)
  await results.getByRole('button', { name: 'التفسير', exact: true }).click()
  await expect(page).toHaveURL(/category=tafsir$/)
  await expect(results.getByRole('button', { name: 'التفسير', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(results.getByRole('article')).toHaveCount(1)
  await page.getByRole('searchbox').fill('غير موجود')
  await page.getByRole('button', { name: 'بحث', exact: true }).click()
  await expect(page).toHaveURL(/category=tafsir$/)
  await expect(results.getByText(/لا توجد فيديوهات متاحة/)).toBeVisible()
  await page.getByRole('searchbox').fill('تفسير')
  await page.getByRole('button', { name: 'بحث', exact: true }).click()
  await results.getByRole('button', { name: 'عرض المزيد' }).click()
  await expect(results.getByRole('article')).toHaveCount(2)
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

test('keeps the previous topics visible and shows card placeholders while a category loads', async ({
  page,
}) => {
  let release = () => {}
  const waiting = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route(/\/api\/youtube\?.*category=hadith(?:&|$)/, async (route) => {
    await waiting
    await route.fulfill({ json: { items: [second], nextPageToken: null } })
  })
  try {
    await page.goto('/lectures')
    const topics = page.getByRole('group', { name: 'تصنيفات المحاضرات' })
    await expect(topics.getByRole('button')).toHaveText([
      'الكل',
      'التفسير',
      'الحديث',
      'السيرة',
      'العقيدة',
      'الفقه',
      'الأخلاق والمواعظ',
      'التزكية',
      'الأسرة',
      'التاريخ',
      'قصص الأنبياء',
      'العبادات',
    ])
    await expect(page.getByRole('link', { name: first.title })).toBeVisible()
    await topics.getByRole('button', { name: 'الحديث', exact: true }).click()
    await expect(page.locator('.lecture-grid')).toHaveAttribute('aria-busy', 'true')
    await expect(page.locator('.lecture-tile--loading')).toHaveCount(8)
    await expect(page.getByRole('link', { name: first.title })).toHaveCount(0)
  } finally {
    release()
  }
  await expect(page.getByRole('link', { name: second.title })).toBeVisible()
  await expect(page.locator('.lecture-tile--loading')).toHaveCount(0)
})

test('official SDK integration, saved lists, notes, continue watching and errors', async ({ page }) => {
  await page.goto('/lectures/watch/' + first.id)
  const main = page.locator('main')
  await expect(main.getByRole('heading', { name: first.title })).toBeVisible()
  const frame = main.locator('iframe')
  await expect(frame).toHaveCount(1)
  await expect(frame).toHaveAttribute('src', /youtube\.com\/embed\/abcdefghijk\?/)
  await expect(frame).toHaveAttribute('src', /autoplay=0/)
  await expect(frame).toHaveAttribute('src', /playsinline=1/)
  await expect(main.getByRole('button', { name: 'ملاحظاتي' })).toHaveAttribute('aria-expanded', 'false')
  await main.locator('summary').first().click()
  const choices = main.locator('.lecture-save__choices')
  for (const width of [320, 360, 390, 430, 768, 1440]) {
    await page.setViewportSize({ width, height: 850 })
    const bounds = (await choices.boundingBox())!
    expect(bounds.x).toBeGreaterThanOrEqual(0)
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(width)
  }
  await main.getByRole('button', { name: 'المفضلة', exact: true }).click()
  await main.getByRole('button', { name: 'شاهد لاحقًا', exact: true }).click()
  await main.locator('summary').first().click()
  await frame.contentFrame().getByRole('button', { name: 'Play' }).click()
  for (const width of [320, 360, 390, 430, 768, 1440]) {
    await page.setViewportSize({ width, height: 850 })
    const stage = main.locator('.lecture-player__stage')
    const iframe = stage.locator('iframe')
    const frame = (await iframe.boundingBox())!
    expect(frame).toEqual(await stage.boundingBox())
    expect(frame.x).toBeGreaterThanOrEqual(0)
    expect(frame.x + frame.width).toBeLessThanOrEqual(width)
    expect(frame.width / frame.height).toBeCloseTo(16 / 9, 2)
  }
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
  await expect(frame).toHaveAttribute('src', /start=30/)
  await expect(frame).toHaveAttribute('src', /autoplay=1/)
  await main.getByRole('button', { name: 'ملاحظاتي' }).click()
  await expect(main.getByLabel('نص الملاحظة')).toHaveValue('ملاحظة شخصية <strong>كنص</strong>')
  await main.getByRole('link', { name: 'أكمل المشاهدة' }).click()
  await main.getByRole('button', { name: /إزالة .* من المتابعة/ }).click()
  await expect(main.getByText(/لا توجد محاضرات بدأت مشاهدتها/)).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('lecture-library-v1'))).toBeNull()
  await page.reload()
  await main.getByRole('link', { name: 'المحفوظات' }).click()
  await expect(main.getByText('لا توجد محاضرات في هذه القائمة.')).toBeVisible()
})

test('keeps the native player usable when the SDK fails and retries controls', async ({ page }) => {
  await page.route('https://www.youtube.com/iframe_api', (route) => route.abort(), { times: 1 })
  await page.goto('/lectures/watch/' + first.id)
  const main = page.locator('main')
  await expect(main.getByRole('alert')).toContainText('تعذّر الاتصال بأدوات المشغّل')
  await expect(main.locator('iframe')).toBeVisible()
  await main.getByRole('button', { name: 'إعادة محاولة التشغيل' }).click()
  await expect(main.getByRole('alert')).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => !!Reflect.get(window, 'testPlayer'))).toBe(true)
  await expect(main.locator('iframe')).toHaveCount(1)
})

test('opens notes before long descriptions and saves them on small screens', async ({ page }) => {
  await page.route('**/api/youtube?mode=video**', (route) =>
    route.fulfill({ json: { ...first, description: 'تفاصيل المحاضرة '.repeat(250) } }),
  )
  await page.addInitScript(() => Object.defineProperty(crypto, 'randomUUID', { value: undefined }))
  for (const width of [320, 360, 390, 430]) {
    await page.setViewportSize({ width, height: 740 })
    await page.goto('/lectures/watch/' + first.id)
    const toggle = page.getByRole('button', { name: 'ملاحظاتي' })
    await toggle.click()
    const input = page.getByLabel('ملاحظة جديدة')
    await expect(input).toBeInViewport({ ratio: 1 })
    await input.fill('ملاحظة قصيرة')
    await page.getByRole('button', { name: 'إضافة ملاحظة' }).click()
    await expect(page.getByLabel('نص الملاحظة')).toHaveValue('ملاحظة قصيرة')
    await toggle.click()
    await toggle.click()
    await expect(page.getByLabel('نص الملاحظة')).toHaveValue('ملاحظة قصيرة')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
})

test('shows YouTube failure without substituting videos', async ({ page }) => {
  await page.route('**/api/youtube?mode=feed**', (route) =>
    route.fulfill({ status: 429, json: { error: 'quotaExceeded' } }),
  )
  await page.goto('/lectures')
  await expect(page.locator('main').getByRole('alert')).toContainText('استُنفدت حصة')
  await expect(page.locator('main article')).toHaveCount(0)
})
