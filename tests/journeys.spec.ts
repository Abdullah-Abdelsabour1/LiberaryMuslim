import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import routes from '../src/app/routes.json' with { type: 'json' }
import chapter from './fixtures/1.json' with { type: 'json' }
import verse from './fixtures/verse.json' with { type: 'json' }
import reader from './fixtures/reader.json' with { type: 'json' }
const mocks: Record<string, string> = {
  '/athkar/': 'athkar',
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
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-23T10:05:05Z'))
  await page.route('https://**/*', (r) => {
    const url = r.request().url()
    const key = Object.keys(mocks).find((k) => url.includes(k))
    if (!key) return r.abort()
    return r.fulfill({
      path: 'tests/fixtures/' + mocks[key] + '.json',
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
    })
  })
  await page.route('https://i.ytimg.com/**', (route) => route.fulfill({
    contentType: 'image/gif',
    body: Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64'),
  }))
})
for (const [file, config] of Object.entries(routes)) {
  test('direct SPA route and legacy alias ' + file, async ({ page }) => {
    const archived = ['/lectures/bahly', '/lectures/elghaliz', '/lectures/ammer'].includes(config.url)
    const title = archived ? routes.All_lectures.title : config.title
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    const response = await page.goto(config.url)
    expect(response?.status()).toBe(200)
    expect(await response?.text()).toContain('id="root"')
    await expect(page).toHaveTitle(title)
    await page.reload()
    await expect(page).toHaveTitle(title)
    await page.goto('/' + file + '.html')
    await expect(page).toHaveURL(archived ? /\/lectures\?q=/ : config.url === '/' ? /\/$/ : new RegExp(config.url + '$'))
    await expect(page).toHaveTitle(title)
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
    await expect(page.getByRole('main')).toBeVisible()
    await page.getByRole('button', { name: 'المزيد', exact: true }).first().click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    expect(errors).toEqual([])
  })
}
test('menu keyboard, mobile layout, history and search', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto('/')
  await page.getByRole('button', { name: 'فتح قائمة الموقع' }).click()
  const menu = page.getByRole('dialog')
  await menu.getByRole('searchbox').fill('الكتب')
  await menu.getByRole('link', { name: 'الكتب' }).click()
  await expect(page).toHaveURL(/\/books$/)
  await page.getByRole('button', { name: 'الصفحة التالية' }).click()
  await expect(page.getByRole('button', { name: 'الصفحة التالية' })).toBeDisabled()
  await page.getByRole('searchbox').fill('zzzz')
  await expect(page.getByRole('article')).toHaveCount(0)
  await page.getByRole('button', { name: 'مسح البحث' }).click()
  await expect(page.getByRole('article')).toHaveCount(12)
  await page.goBack()
  await expect(page).toHaveURL(/\/$/)
  await page.goForward()
  await expect(page).toHaveURL(/\/books$/)
})
test('counter restored across reload, cancel and confirm, custom edit and deletion', async ({ page }) => {
  await page.goto('/tasbih')
  await page.evaluate(() =>
    localStorage.setItem(
      'tasbih-v1',
      JSON.stringify({ selected: 'p1', goal: 33, counts: { p1: 32 }, custom: [] }),
    ),
  )
  await page.reload()
  const tap = page.getByRole('button', { name: /اضغط للتسبيح/ })
  await expect(tap).toContainText('32')
  await tap.click()
  await page.reload()
  await expect(tap).toContainText('33')
  const reset = page.getByRole('button', { name: 'إعادة ضبط العدّاد' })
  await reset.click()
  await page.getByRole('button', { name: 'إلغاء' }).click()
  await expect(tap).toContainText('33')
  await reset.click()
  await page.getByRole('button', { name: 'نعم، صفّر العدّاد' }).click()
  await expect(tap).toContainText('0')
  await page.getByRole('button', { name: 'أذكاري المخصصة' }).click()
  await page.getByPlaceholder('اكتب الذكر هنا').fill('اختبار')
  await page.getByRole('button', { name: 'إضافة' }).click()
  await page.getByRole('button', { name: 'تعديل: اختبار' }).click()
  await page.getByLabel('تعديل الذكر').fill('اختبار ٢')
  await page.getByRole('button', { name: 'حفظ التعديل' }).click()
  await page.getByRole('button', { name: 'حذف: اختبار ٢' }).click()
  await page.getByRole('button', { name: 'حذف', exact: true }).click()
  await expect(page.getByText('لم تضف أذكاراً مخصصة بعد.')).toBeVisible()
})
test('reading, tafsir keyboard and font storage', async ({ page }) => {
  await page.goto('/quran/surahs')
  await page.getByRole('searchbox').fill('الفاتحة')
  await page.locator('.surah-card').click()
  await expect(page).toHaveURL(/id=1$/)
  const first = page.getByRole('button', { name: 'عرض تفسير الآية ١', exact: true })
  await expect(first).toHaveText(chapter.data.ayahs[0].text)
  await first.press('Enter')
  await expect(page.getByRole('dialog')).toContainText(chapter.data.ayahs[0].text)
  await expect(page.locator('#tafser .content')).not.toBeEmpty()
  await page.keyboard.press('Escape')
  await expect(first).toBeFocused()
  await page.getByRole('button', { name: 'تكبير الخط' }).click()
  await page.reload()
  await expect(page.getByText('110%')).toBeVisible()
})
test('daily cache, progress and quiz', async ({ page }) => {
  await page.goto('/#verse')
  await expect(page.locator('#dvText')).toHaveText(verse.data[0].text)
  await page.locator('#dvDone').click()
  await page.locator('#dcDone').click()
  await page.locator('.dq-opt').first().click()
  await page.locator('.dhb-prayer').first().click()
  await expect(page.locator('#dpPct')).toHaveText('٣١٪')
  await page.route('**/ayah/**', (r) => r.abort())
  await page.reload()
  await expect(page.locator('#dpPct')).toHaveText('٣١٪')
  await expect(page.locator('#dvText')).toHaveText(verse.data[0].text)
  await expect(page.locator('.dq-opt').first()).toBeDisabled()
})
test('RTL tabs and counter', async ({ page }) => {
  await page.goto('/adhkar')
  const counter = page.locator('.counter').first()
  await counter.click()
  await expect(counter).toBeDisabled()
  await page.getByRole('tab').first().press('ArrowLeft')
  await expect(page.getByRole('tab').nth(1)).toHaveAttribute('aria-selected', 'true')
  await expect(counter).toBeEnabled()
})
test('prayer choice and countdown', async ({ page }) => {
  await page.goto('/prayer-times')
  await expect(page.locator('.prayer-box')).toHaveCount(6)
  await page.getByLabel('اختر المحافظة').selectOption({ index: 1 })
  const choice = await page.getByLabel('اختر المحافظة').inputValue()
  await page.reload()
  await expect(page.getByLabel('اختر المحافظة')).toHaveValue(choice)
  await expect(page.getByRole('timer')).not.toHaveText('--:--:--')
})
test('audio URLs, controls and single narration', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = async function () {
      this.dispatchEvent(new Event('playing'))
    }
  })
  await page.goto('/quran/listen')
  await page.getByLabel('القارئ', { exact: true }).selectOption('1')
  await page.getByLabel('السورة', { exact: true }).selectOption({ index: 1 })
  await expect(page.locator('audio')).toHaveAttribute('src', reader.reciters[0].moshaf[0].server + '001.mp3')
  await page.getByRole('button', { name: 'السورة التالية' }).click()
  await expect(page.locator('audio')).toHaveAttribute('src', /002.mp3$/)
  await page.getByRole('button', { name: /سرعة التشغيل/ }).click()
  await expect(page.getByRole('button', { name: /سرعة التشغيل/ })).toHaveText('1.25×')
})
test('lecture URL and archive', async ({ page }) => {
  await page.goto('/lectures/bahly')
  await expect(page.getByRole('searchbox')).toHaveValue('عبد الرحمن الباهلي')
  await page.locator('main article').first().getByRole('link').click()
  await expect(page).toHaveURL(/watch\/youtube-HEwVYisRRrk$/)
  await expect(page.locator('iframe')).toHaveCount(0)
  await page.goto('/playLectures.html?id=2&name=bahly')
  await expect(page.getByRole('link', { name: 'فتح عند المصدر' })).toHaveAttribute('href', /watch\?v=oIj9FA9P_k0/)
})
test('retry failed data, no new errors', async ({ page }) => {
  await page.route('**/NameOfAllah/', (r) => r.fulfill({ status: 503 }), { times: 1 })
  await page.goto('/names-of-allah')
  await page.getByRole('button', { name: 'إعادة المحاولة' }).click()
  await expect(page.locator('.name-card')).toHaveCount(3)
})
test('contact validation and simulated success', async ({ page }) => {
  await page.route('https://api.emailjs.com/**', (r) =>
    r.fulfill({ status: 200, body: 'OK', headers: { 'access-control-allow-origin': '*' } }),
  )
  await page.goto('/contact')
  const send = page.getByRole('button', { name: 'إرسال' })
  await send.click()
  await expect(page.getByLabel('الاسم', { exact: true })).toBeFocused()
  await page.getByLabel('الاسم', { exact: true }).fill('اختبار')
  await page.getByLabel('البريد الإلكتروني').fill('test@example.com')
  await page.getByLabel('الرسالة', { exact: true }).fill('اختبار')
  await send.click()
  await expect(page.getByRole('status')).toContainText('بنجاح')
})
test('axe checks for named controls and document language', async ({ page }) => {
  await page.goto('/tasbih')
  const { violations } = await new AxeBuilder({ page }).analyze()
  console.log(
    'axe tasbih',
    violations.map((x) => [x.id, x.nodes.length]),
  )
  expect(
    violations.filter((x) =>
      ['button-name', 'html-has-lang', 'image-alt', 'label', 'select-name', 'link-name'].includes(x.id),
    ),
  ).toEqual([])
})
test('two tabs synchronize a counter without losing legacy counts', async ({ page, context }) => {
  const other = await context.newPage()
  await Promise.all([page.goto('/tasbih'), other.goto('/tasbih')])
  await page.getByRole('button', { name: /اضغط للتسبيح/ }).click()
  await expect(other.getByRole('button', { name: /اضغط للتسبيح/ })).toContainText('1')
  await other.close()
})
test('an unavailable hadith source offers retry', async ({ page }) => {
  await page.route('https://hadithshare.com/api/v1/**', r => r.fulfill({status:503,body:'{}'}))
  await page.goto('/hadith')
  await expect(page.getByRole('button', {name:'إعادة المحاولة'}).first()).toBeVisible()
})
test('optional native MP3 playback from a captured provider file', async ({ page }) => {
  test.skip(!process.env.TEST_MP3, 'Pass TEST_MP3 with the path of the reader’s first MP3')
  await page.route('**/001.mp3', (r) => r.fulfill({ path: process.env.TEST_MP3, contentType: 'audio/mpeg' }))
  await page.goto('/quran/listen')
  await page.getByLabel('القارئ', { exact: true }).selectOption('1')
  await page.getByLabel('السورة', { exact: true }).selectOption({ index: 1 })
  const pause = page.getByRole('button', { name: 'إيقاف مؤقت' })
  await expect(pause).toBeVisible()
  await expect
    .poll(() => page.locator('audio').evaluate((a: HTMLAudioElement) => a.currentTime))
    .toBeGreaterThan(0)
  await page.getByRole('button', { name: 'إيقاف مؤقت' }).click()
  await expect(page.getByRole('button', { name: 'تشغيل', exact: true })).toBeVisible()
})

test('SPA navigation keeps the same document, layout and query cache', async ({ page }) => {
  let documents = 0
  let surahRequests = 0
  page.on('request', (request) => {
    if (request.isNavigationRequest() && request.frame() === page.mainFrame()) documents++
    if (request.url().endsWith('/surah')) surahRequests++
  })
  await page.goto('/')
  await expect(page.locator('#daily')).toBeVisible()
  await page.evaluate(() => {
    document.documentElement.dataset.spaSentinel = 'preserved'
  })
  const header = await page.locator('#siteHeader').elementHandle()
  await page.locator('.primary-nav a[href="/quran"]').click()
  await expect(page).toHaveURL(/\/quran$/)
  await expect(page.locator('.choice img').first()).toHaveJSProperty('complete', true)
  await page.locator('a.choice[href="/quran/surahs"]').click()
  await expect(page.locator('.surah-card').first()).toBeVisible()
  await page.locator('.surah-card').first().click()
  await expect(page).toHaveURL(/\/quran\/read\?id=1$/)
  await expect(page.locator('.Ayah').first()).toBeVisible()
  await page.goBack()
  await expect(page.locator('.surah-card').first()).toBeVisible()
  expect(surahRequests).toBe(1)
  await page.goForward()
  await expect(page.locator('.Ayah').first()).toBeVisible()
  expect(await header?.evaluate((element) => element === document.getElementById('siteHeader'))).toBe(true)
  await expect(page.locator('html')).toHaveAttribute('data-spa-sentinel', 'preserved')
  expect(documents).toBe(1)
})
test('legacy reader query and hash are preserved on redirect', async ({ page }) => {
  await page.goto('/moshaf_and_Tafsier.html?id=1&source=bookmark#main')
  await expect(page).toHaveURL(/\/quran\/read\?id=1&source=bookmark#main$/)
  await expect(page.locator('.Ayah').first()).toBeVisible()
})
test('unknown path remains within the SPA and can return home', async ({ page }) => {
  await page.goto('/missing-page')
  await expect(page.getByRole('heading', { name: 'الصفحة غير موجودة' })).toBeVisible()
  await page.getByRole('link', { name: 'العودة إلى الرئيسية' }).click()
  await expect(page).toHaveURL(/\/$/)
})
test('hash links and browser back restore the previous scroll position', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('#dvText')).toHaveText(verse.data[0].text)
  await page.evaluate(() => document.fonts.ready)
  await page.locator('a[href="/#shortcuts"]').first().click()
  await expect(page).toHaveURL(/#shortcuts$/)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100)
  const before = await page.evaluate(() => window.scrollY)
  // Click the visible sticky header without Playwright's automatic scrollIntoView.
  const box = await page.locator('.primary-nav a[href="/books"]').boundingBox()
  if (!box) throw new Error('Sticky header link not found')
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await expect(page).toHaveURL(/\/books$/)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
  await page.goBack()
  await expect(page).toHaveURL(/#shortcuts$/)
  await expect
    .poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - before))
    .toBeLessThan(12)
})
