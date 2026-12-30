import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import routes from '../src/app/routes.json' with { type: 'json' }
import chapter from './fixtures/1.json' with { type: 'json' }
import verse from './fixtures/verse.json' with { type: 'json' }
import reader from './fixtures/reader.json' with { type: 'json' }
import timingFixture from './fixtures/timings.json' with { type: 'json' }
import { order as prayers } from '../src/features/prayer/clock'
const mocks: Record<string, string> = {
  'quran.yousefheiba.com/api/azkar': 'azkar-api',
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
  await page.route('https://mihrab-api.elghamri.se/v1/**', (route) => {
    const places = [
      { id: 'egypt:6', name: 'أسيوط', lat: 27.18, lon: 31.18, tz: 'Africa/Cairo' },
      { id: 'egypt:1', name: 'القاهرة', lat: 30.04, lon: 31.24, tz: 'Africa/Cairo' },
    ]
    const url = new URL(route.request().url())
    const day = (date: string | null) => ({
      date,
      status: 'certified',
      clock: { zone: 'Africa/Cairo' },
      times: Object.fromEntries(
        prayers.map((key) => {
          const printed = timingFixture.data.timings[key]
          return [key.toLowerCase(), { printed, instant: date + 'T' + printed + ':00+02:00' }]
        }),
      ),
    })
    return route.fulfill({
      json: url.pathname.endsWith('/places')
        ? places
        : {
            place: places.find((place) => place.id === url.searchParams.get('place')),
            days: [day(url.searchParams.get('from')), day(url.searchParams.get('to'))],
          },
      headers: { 'access-control-allow-origin': '*' },
    })
  })
  await page.route('https://api.quranpedia.net/v2/ayahs/**', (route) =>
    route.fulfill({
      json: { data: { key: '1:1', tafsirs: [{ id: 136, language: 'ar', text: 'اختبار عرض التفسير' }] } },
      headers: { 'access-control-allow-origin': '*' },
    }),
  )
  await page.route('**/api/youtube?**', (route) =>
    route.fulfill({ json: { items: [], nextPageToken: null } }),
  )
  await page.route('**/api/books?**', (route) => route.fulfill({ json: { items: [], pages: 0 } }))
  await page.route('https://hadithshare.com/api/v1/**', (route) => {
    const pathname = new URL(route.request().url()).pathname
    return route.fulfill({
      json: {
        data: pathname.endsWith('/categories')
          ? []
          : { id: 1, arabic: { text: 'نص للاختبار' }, source: {}, url: 'https://hadithshare.com/' },
      },
      headers: { 'access-control-allow-origin': '*' },
    })
  })
  await page.route('https://ummahapi.com/api/duas', (route) =>
    route.fulfill({
      json: { success: true, data: { duas: [] } },
      headers: { 'access-control-allow-origin': '*' },
    }),
  )
  await page.route('https://i.ytimg.com/**', (route) =>
    route.fulfill({
      contentType: 'image/gif',
      body: Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64'),
    }),
  )
  await page.route('https://bayanquran.com/img/**', (route) =>
    route.fulfill({
      contentType: 'image/gif',
      body: Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64'),
    }),
  )
})
for (const [file, config] of Object.entries(routes)) {
  test('direct SPA route and legacy alias ' + file, async ({ page }) => {
    const title = config.title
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
    await expect(page).toHaveURL(config.url === '/' ? /\/$/ : new RegExp(config.url + '$'))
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
  await page.route('**/api/books?**', (route) => {
    const query = new URL(route.request().url()).searchParams.get('q')
    const items = query
      ? []
      : Array.from({ length: 12 }, (_, i) => ({
          id: String(i + 1),
          title: 'كتاب ' + (i + 1),
          author: '',
          description: '',
          image: null,
          files: [],
        }))
    return route.fulfill({ json: { items, pages: query ? 0 : 2 } })
  })
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto('/')
  const headerToggle = page.getByRole('button', { name: 'فتح قائمة الموقع', includeHidden: true })
  const bottomNav = page.locator('.bottom-nav')
  await expect(headerToggle).toBeHidden()
  await expect(bottomNav).toBeVisible()
  await page.setViewportSize({ width: 767, height: 800 })
  await expect(headerToggle).toBeHidden()
  await expect(bottomNav).toBeVisible()
  await page.setViewportSize({ width: 768, height: 800 })
  await expect(headerToggle).toBeVisible()
  await expect(bottomNav).toBeHidden()
  await page.setViewportSize({ width: 320, height: 800 })
  const more = bottomNav.getByRole('button', { name: 'المزيد' })
  await more.press('Enter')
  const menu = page.getByRole('dialog')
  await expect(menu.getByRole('link', { name: 'الأدعية' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(more).toBeFocused()
  await more.click()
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
  const tap = page.locator('#tsTap')
  await expect(tap).toContainText('32')
  await tap.click()
  await expect(tap).toBeDisabled()
  await tap.press('Enter')
  await tap.press('Space')
  await expect(page.locator('#tsCount')).toHaveText('33')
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
test('counter caps legacy progress when displaying a smaller goal', async ({ page }) => {
  await page.goto('/tasbih')
  await page.evaluate(() =>
    localStorage.setItem(
      'tasbih-v1',
      JSON.stringify({ selected: 'p1', goal: 33, counts: { p1: 35 }, custom: [] }),
    ),
  )
  await page.reload()
  const tap = page.locator('#tsTap')
  await expect(tap).toBeDisabled()
  await expect(page.locator('#tsCount')).toHaveText('33')
  await page.getByRole('button', { name: '١٠٠', exact: true }).click()
  await expect(page.locator('#tsCount')).toHaveText('35')
  await tap.click()
  await expect(page.locator('#tsCount')).toHaveText('36')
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
  await expect(page.locator('#tafser .content')).toContainText('اختبار عرض التفسير')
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
test('keeps the drawer, daily progress and reader controls within narrow viewports', async ({ page }) => {
  for (const width of [320, 360, 390, 430]) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/')
    await expect(page.locator('.dp__stats')).toBeVisible()
    const drawer = page.locator('.drawer')
    const bounds = await drawer.evaluate((element) => element.getBoundingClientRect().toJSON())
    expect(bounds.left).toBeGreaterThanOrEqual(0)
    expect(bounds.right).toBeLessThanOrEqual(width)
    await page.locator('.bottom-nav').getByRole('button', { name: 'المزيد' }).click()
    await expect(drawer).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await page.keyboard.press('Escape')
    await page.goto('/quran/read?id=1')
    const toolbar = page.getByRole('toolbar', { name: 'أدوات القراءة' })
    await toolbar.getByRole('button', { name: 'تكبير الخط' }).click()
    expect(await toolbar.evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(
      await toolbar.evaluate((element) => element.clientWidth),
    )
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
})
test('RTL tabs and counter', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 })
  await page.goto('/adhkar')
  const tablist = page.getByRole('tablist', { name: 'تصنيفات الأذكار' })
  const tabs = tablist.getByRole('tab')
  await expect(tabs).toHaveCount(8)
  await expect(tablist).toHaveCSS('scrollbar-width', 'thin')
  await expect(page.getByText('مرّر أفقيًا لعرض باقي التصنيفات')).toBeVisible()
  expect(await tablist.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  await tablist.hover()
  await page.mouse.wheel(-320, 0)
  await expect.poll(() => tablist.evaluate((element) => Math.abs(element.scrollLeft))).toBeGreaterThan(0)
  const texts = page.locator('.thkr')
  await expect(texts).toHaveText(['أصبحنا وأصبح الملك لله', 'الحمد لله الذي أحيانا'])
  await page.locator('.counter').last().click()
  await expect(page.locator('.counter').last()).toBeDisabled()
  const counter = page.locator('.counter').first()
  await counter.click()
  await expect(counter).toBeDisabled()
  await tabs.first().press('ArrowLeft')
  await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true')
  await expect(counter).toBeEnabled()
  await expect(page.locator('.thkr').first()).toHaveText('أمسينا وأمسى الملك لله')
  await page.getByRole('tab', { name: 'أذكار النوم' }).click()
  await expect(page.locator('.thkr').first()).toHaveText('باسمك اللهم أموت وأحيا')
  await page.getByRole('tab', { name: 'أذكار الصلاة' }).click()
  await expect(page.locator('.thkr').first()).toHaveText('أستغفر الله')
  await expect(counter).toHaveText('٣')
  await counter.click()
  await expect(counter).toHaveText('٢')
  for (const [name, text] of [
    ['أذكار الأذان', 'لا حول ولا قوة إلا بالله'],
    ['أذكار الوضوء', 'بسم الله'],
    ['أذكار المسجد', 'اللهم افتح لي أبواب رحمتك'],
    ['أذكار الطعام والشراب', 'الحمد لله الذي أطعمنا وسقانا'],
  ]) {
    await tablist.getByRole('tab', { name }).click()
    await expect(texts).toHaveText(text)
  }
  await tabs.last().press('ArrowLeft')
  await expect(tabs.first()).toBeFocused()
  await expect(texts).toHaveCount(2)
})
test('prayer choice and countdown', async ({ page }) => {
  await page.goto('/prayer-times')
  await expect(page.locator('.prayer-box')).toHaveCount(6)
  await page.getByLabel('اختر المدينة').selectOption('egypt:1')
  await page.reload()
  await expect(page.getByLabel('اختر المدينة')).toHaveValue('egypt:1')
  await expect(page.getByRole('timer')).not.toHaveText('--:--:--')
})
test('audio URLs, controls and single narration', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = async function () {
      this.dispatchEvent(new Event('playing'))
    }
  })
  await page.goto('/quran/listen')
  await page.getByRole('button', { name: 'اختيار قارئ' }).click()
  await page.getByRole('searchbox', { name: 'ابحث باسم القارئ' }).fill('ابراهيم')
  await page.getByRole('button', { name: 'إبراهيم الأخضر' }).click()
  await expect(page.getByRole('region', { name: 'الرواية', exact: true })).toContainText(
    reader.reciters[0].moshaf[0].name,
  )
  await expect(page.getByRole('radio')).toHaveCount(0)
  await page.getByRole('searchbox', { name: 'ابحث باسم السورة أو رقمها' }).fill('الفاتحة')
  await page.getByRole('button', { name: 'تشغيل سورة الفاتحة' }).click()
  await expect(page.locator('audio')).toHaveAttribute('src', reader.reciters[0].moshaf[0].server + '001.mp3')
  await page.getByRole('button', { name: 'السورة التالية' }).click()
  await expect(page.locator('audio')).toHaveAttribute('src', /002.mp3$/)
  await page.getByRole('button', { name: /سرعة التشغيل/ }).click()
  await expect(page.getByRole('button', { name: /سرعة التشغيل/ })).toHaveText('1.25×')
})
test('audio uses the shared banner and uniform reciter cards', async ({ page }) => {
  await page.route('**/reciters?language=ar', (route) =>
    route.fulfill({
      json: {
        reciters: [
          { id: 102, name: 'ماهر المعيقلي' },
          { id: 118, name: 'محمود خليل الحصري' },
          { id: 99999, name: 'قارئ باسم طويل لاختبار ثبات أبعاد البطاقة' },
        ],
      },
      headers: { 'access-control-allow-origin': '*' },
    }),
  )
  await page.goto('/quran/listen')
  await expect(page.locator('main > .page-head')).toBeVisible()
  await page.getByRole('button', { name: 'اختيار قارئ' }).click()
  const cards = page.locator('.audio-reciter-card')
  await expect(cards).toHaveCount(3)
  await expect(cards.locator('img')).toHaveCount(2)
  for (const width of [320, 360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 })
    const sizes = await cards.evaluateAll((nodes) => nodes.map((node) => {
      const { width, height } = node.getBoundingClientRect()
      return [width, height].join('×')
    }))
    expect(new Set(sizes).size).toBe(1)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  }
})
test('audio clears the old stream when changing narrator or narration', async ({ page }) => {
  const options = [
    { id: 102, name: 'حفص عن عاصم - مرتل', server: 'https://cdn.mp3quran.net/audio/maher-muaiqly/r1/', surah_list: '1,2' },
    { id: 103, name: 'حفص عن عاصم - المصحف المعلم', server: 'https://cdn.mp3quran.net/audio/maher-muaiqly/r2/', surah_list: '1,3' },
  ]
  await page.route('**/reciters?language=ar', (route) =>
    route.fulfill({
      json: { reciters: [{ id: 102, name: 'ماهر المعيقلي' }, reader.reciters[0]] },
      headers: { 'access-control-allow-origin': '*' },
    }),
  )
  await page.route('**/reciters?language=ar&reciter=102', (route) =>
    route.fulfill({
      json: { reciters: [{ moshaf: options }] },
      headers: { 'access-control-allow-origin': '*' },
    }),
  )
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = async function () {
      this.dispatchEvent(new Event('playing'))
    }
  })
  await page.setViewportSize({ width: 390, height: 780 })
  await page.goto('/quran/listen')
  await page.getByRole('button', { name: 'ماهر المعيقلي', exact: true }).click()
  const first = page.getByRole('radio', { name: options[0].name, exact: true })
  const second = page.getByRole('radio', { name: options[1].name, exact: true })
  await first.check()
  await page.getByRole('button', { name: 'تشغيل سورة الفاتحة' }).click()
  const audio = page.locator('audio')
  await expect(audio).toHaveAttribute('src', options[0].server + '001.mp3')
  await expect(page.getByRole('complementary', { name: 'المشغّل المصغّر' })).toBeVisible()
  await first.focus()
  await page.keyboard.press('ArrowDown')
  await expect(second).toBeChecked()
  await expect(audio).not.toHaveAttribute('src')
  await expect(page.getByRole('complementary', { name: 'المشغّل المصغّر' })).toBeHidden()
  await expect(page.getByRole('button', { name: 'السورة التالية' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'تشغيل سورة البقرة' })).toHaveCount(0)
  await page.getByRole('button', { name: 'تشغيل سورة الفاتحة' }).click()
  await page.getByRole('button', { name: 'السورة التالية' }).click()
  await expect(audio).toHaveAttribute('src', options[1].server + '003.mp3')
  await page.getByRole('button', { name: 'السورة السابقة' }).click()
  await expect(audio).toHaveAttribute('src', options[1].server + '001.mp3')
  await page.getByRole('button', { name: 'تغيير القارئ' }).click()
  await page.getByRole('button', { name: 'إبراهيم الأخضر' }).click()
  await expect(audio).not.toHaveAttribute('src')
  await page.getByRole('button', { name: 'تشغيل سورة الفاتحة' }).click()
  await expect(audio).toHaveAttribute('src', reader.reciters[0].moshaf[0].server + '001.mp3')
})
test('audio mini player stays above mobile navigation and shares playback', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 680 })
  await page.addInitScript(() => {
    const playing = new WeakSet<HTMLMediaElement>()
    Object.defineProperty(HTMLMediaElement.prototype, 'paused', {
      get() {
        return !playing.has(this)
      },
    })
    HTMLMediaElement.prototype.play = async function () {
      playing.add(this)
      this.dispatchEvent(new Event('playing'))
    }
    HTMLMediaElement.prototype.pause = function () {
      playing.delete(this)
      this.dispatchEvent(new Event('pause'))
    }
  })
  await page.goto('/quran/listen')
  const mini = page.getByRole('complementary', { name: 'المشغّل المصغّر' })
  const player = page.getByRole('region', { name: 'مشغّل التلاوة' })
  await expect(mini).toBeHidden()
  await page.getByRole('button', { name: 'اختيار قارئ' }).click()
  await page.getByRole('button', { name: 'إبراهيم الأخضر' }).click()
  await page.getByRole('button', { name: 'تشغيل سورة الفاتحة' }).press('Enter')
  await expect(mini).toContainText('سورة الفاتحة')
  await mini.getByRole('button', { name: 'إيقاف مؤقت' }).click()
  await expect(player.getByRole('button', { name: 'تشغيل', exact: true })).toBeEnabled()
  await mini.getByRole('button', { name: 'تشغيل', exact: true }).click()
  await expect(player.getByRole('button', { name: 'إيقاف مؤقت' })).toBeEnabled()
  await page.getByRole('searchbox', { name: 'ابحث باسم السورة أو رقمها' }).fill('الناس')
  await expect(mini).toContainText('سورة الفاتحة')
  await page.getByRole('searchbox', { name: 'ابحث باسم السورة أو رقمها' }).clear()
  const list = page.getByRole('region', { name: 'قائمة أسماء السور' })
  await expect(list).toHaveCSS('scrollbar-width', 'none')
  const search = page.getByRole('searchbox', { name: 'ابحث باسم السورة أو رقمها' })
  expect(await list.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true)
  await list.scrollIntoViewIfNeeded()
  await list.focus()
  const searchTop = (await search.boundingBox())!.y
  await page.keyboard.press('End')
  await expect.poll(() => list.evaluate((element) => element.scrollTop)).toBeGreaterThan(0)
  expect((await search.boundingBox())!.y).toBe(searchTop)
  const lastSurah = page.getByRole('button', { name: 'تشغيل سورة الناس', exact: true })
  await lastSurah.press('Enter')
  await expect(lastSurah).toHaveCount(0)
  await expect(list.getByRole('button', { name: 'إيقاف مؤقت لسورة الناس', exact: true })).toHaveAttribute('aria-current', 'true')
  for (const width of [320, 360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 680 })
    if (width < 768) {
      const miniBox = await mini.boundingBox()
      const navBox = await page.locator('.bottom-nav').boundingBox()
      expect(miniBox!.y + miniBox!.height).toBeLessThan(navBox!.y)
    } else {
      await expect(mini).toBeHidden()
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  }
  await expect(page.locator('audio')).toHaveCount(1)
})
test('corrects the duplicated ID for Al-Muntaqim while preserving both entries', async ({ page }) => {
  const entries = [
    { id: 91, name: 'الْمُنْتَقِمُ', text: 'شرح المنتقم من المصدر' },
    { id: 91, name: 'المانع', text: 'شرح المانع من المصدر' },
  ]
  await page.route('**/NameOfAllah/', (route) =>
    route.fulfill({ json: entries, headers: { 'access-control-allow-origin': '*' } }),
  )
  await page.goto('/names-of-allah')
  const cards = page.locator('.name-card')
  await expect(cards).toHaveCount(2)
  await expect(cards.locator('.card_id')).toHaveText(['٨١', '٩١'])
  await expect(cards.locator('h3')).toHaveText(entries.map(({ name }) => name))
  await expect(cards.locator('p')).toHaveText(entries.map(({ text }) => text))
})
test('expands long name explanations without stretching other cards or covering the next row', async ({ page }) => {
  const short = { id: 1, name: 'الرحمن', text: 'واسع الرحمة' }
  const long = { id: 2, name: 'الرحيم', text: 'شرح معنى الاسم باللغة العربية. '.repeat(20).trim() }
  await page.route('**/NameOfAllah/', (route) =>
    route.fulfill({
      json: [short, long, { ...short, id: 3, name: 'الملك' }, { ...short, id: 4, name: 'القدوس' }],
      headers: { 'access-control-allow-origin': '*' },
    }),
  )
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 850 })
    await page.goto('/names-of-allah')
    const cards = page.locator('.name-card')
    const longCard = cards.nth(1)
    const nextRowCard = cards.nth(width === 320 ? 2 : 3)
    const toggle = longCard.getByRole('button')
    await expect(longCard).toHaveCSS('padding', '16px')
    await expect(page.locator('.names-grid')).toHaveCSS('gap', '28px 12px')
    await expect(toggle).toBeVisible()
    await expect(cards.first().getByRole('button')).toHaveCount(0)
    const closed = (await longCard.boundingBox())!
    const collapsed = closed.height
    const arrow = (await toggle.boundingBox())!
    expect(collapsed).toBeLessThan(235)
    expect((await cards.first().boundingBox())!.height).toBeCloseTo(collapsed)
    expect(Math.abs(arrow.x + arrow.width / 2 - (closed.x + closed.width / 2))).toBeLessThan(2)
    expect(Math.abs(arrow.y + arrow.height / 2 - (closed.y + closed.height))).toBeLessThan(2)
    await toggle.press('Enter')
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    const open = (await longCard.boundingBox())!
    expect(open.height).toBeGreaterThan(collapsed)
    const openArrow = (await toggle.boundingBox())!
    expect((await nextRowCard.boundingBox())!.y).toBeGreaterThan(openArrow.y + openArrow.height)
    expect((await cards.first().boundingBox())!.height).toBeCloseTo(collapsed)
    await expect(longCard.locator('p')).toHaveText(long.text)
    expect(await longCard.locator('.name-card__meaning').evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(true)
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  }
})
test('retry failed data, no new errors', async ({ page }) => {
  await page.route(/\/NameOfAllah\//, (r) => r.fulfill({ status: 503 }), { times: 1 })
  await page.goto('/names-of-allah')
  await page.getByRole('button', { name: 'إعادة المحاولة' }).click()
  await expect(page.locator('.name-card')).toHaveCount(3)
})
test('contact validation and simulated success', async ({ page }) => {
  await page.route('https://api.emailjs.com/**', (r) =>
    r.fulfill({ status: 200, body: 'OK', headers: { 'access-control-allow-origin': '*' } }),
  )
  await page.goto('/contact')
  const photo = page.locator('.contact-art img')
  await expect(photo).toHaveAttribute('src', '/images/contact-library.webp')
  await expect.poll(() => photo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(900)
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
  await page.route('https://hadithshare.com/api/v1/**', (r) => r.fulfill({ status: 503, body: '{}' }))
  await page.goto('/hadith')
  await expect(page.getByRole('button', { name: 'إعادة المحاولة' }).first()).toBeVisible()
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
  await expect(page.locator('#shortcuts, a[href="/#shortcuts"]')).toHaveCount(0)
  await page.getByRole('navigation', { name: 'أقسام اليوم' }).getByRole('link', { name: 'إنجازي' }).click()
  await expect(page).toHaveURL(/#progress$/)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100)
  const before = await page.evaluate(() => window.scrollY)
  // Click the visible sticky header without Playwright's automatic scrollIntoView.
  const box = await page.locator('.primary-nav a[href="/books"]').boundingBox()
  if (!box) throw new Error('Sticky header link not found')
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await expect(page).toHaveURL(/\/books$/)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
  await page.goBack()
  await expect(page).toHaveURL(/#progress$/)
  await expect
    .poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - before))
    .toBeLessThan(12)
})
