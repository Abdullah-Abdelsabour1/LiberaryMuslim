import { expect, test } from '@playwright/test'

const endpoint = 'https://ummahapi.com/api/duas'
const cors = { 'access-control-allow-origin': '*' }
const quran = {
  id: 29,
  arabic: 'رَبَّنَا ظَلَمْنَا أَنْفُسَنَا وَإِنْ لَمْ تَغْفِرْ لَنَا وَتَرْحَمْنَا لَنَكُونَنَّ مِنَ الْخَاسِرِينَ',
  category: 'forgiveness',
  reference: 'Quran 7:23',
}
const prophetic = {
  id: 23,
  arabic: 'اللَّهُمَّ افْتَحْ لِي أَبْوَابَ رَحْمَتِكَ',
  category: 'masjid',
  reference: 'Sahih Muslim 713',
}
const duplicate = { ...quran, id: 80, same_as: 29 }
const omitted = { ...prophetic, id: 1, category: 'morning' }
const payload = { success: true, data: { duas: [quran, prophetic, duplicate, omitted] } }

test('searches Arabic, filters by reference, opens and copies the full dua, and persists favorites', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.route(endpoint, (route) => route.fulfill({ headers: cors, json: payload }))
  await page.goto('/duas')
  const main = page.getByRole('main')
  const list = main.locator('article.dua-card')
  await expect(list).toHaveCount(2)
  await expect(main.getByRole('button', { name: 'أدعية أخرى' })).toHaveCount(0)
  const topics = main.getByRole('group', { name: 'تصنيفات الأدعية' })
  const labels = ['الكل', 'أدعية من القرآن', 'أدعية نبوية', 'الاستغفار', 'المسجد']
  await expect(topics.getByRole('button')).toHaveText(labels)
  await expect(main.getByRole('link', { name: 'UmmahAPI' })).toHaveCount(0)
  await topics.getByRole('button', { name: 'المسجد' }).click()
  await expect(topics.getByRole('button', { name: 'المسجد' })).toHaveAttribute('aria-pressed', 'true')
  await expect(list.locator('.dua-text')).toHaveText(prophetic.arabic)
  await main.getByRole('button', { name: 'أدعية من القرآن' }).click()
  await expect(topics.getByRole('button')).toHaveText(labels)
  await expect(topics.getByRole('button', { pressed: true })).toHaveText('أدعية من القرآن')
  await expect(list).toHaveCount(1)
  const search = main.getByRole('searchbox')
  await search.fill('ظلمنا انفسنا')
  await expect(list).toHaveCount(1)
  await search.fill('كلمة لا توجد')
  await expect(main.getByRole('heading', { name: 'لا توجد أدعية مطابقة' })).toBeVisible()
  await main.getByRole('button', { name: 'مسح البحث' }).click()
  const reader = list.getByRole('button', { name: 'قراءة الدعاء' })
  await reader.focus()
  await reader.press('Enter')
  const dialog = main.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect(dialog.locator('.dua-text')).toHaveText(quran.arabic)
  await expect(dialog.getByText('القرآن الكريم 7:23')).toBeVisible()
  await expect(dialog.getByRole('button', { name: /نسخ/ })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(reader).toBeFocused()
  await reader.press('Enter')
  await dialog.locator('.dua-text').click()
  await expect(dialog).toBeVisible()
  await page.mouse.click(8, 8)
  await expect(dialog).toBeHidden()
  await expect(reader).toBeFocused()
  const copy = list.getByRole('button', { name: 'نسخ', exact: true })
  await expect(copy).toHaveCount(1)
  await copy.click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(quran.arabic)
  await list.getByRole('button', { name: 'حفظ في المفضلة' }).click()
  await main.getByRole('link', { name: 'المفضلة', exact: true }).click()
  await page.reload()
  await expect(list.locator('.dua-text')).toHaveText(quran.arabic)
  const remove = list.getByRole('button', { name: 'إزالة من المفضلة' })
  await expect(remove).toHaveAttribute('aria-pressed', 'true')
  await remove.click()
  await expect(main.getByRole('heading', { name: 'مفضلتك فارغة' })).toBeVisible()
})

test('scrolls topic chips inside the narrow container', async ({ page }) => {
  const categories = [
    'forgiveness',
    'distress',
    'guidance',
    'knowledge',
    'gratitude',
    'protection',
    'parents',
    'children',
    'travel',
    'weather',
  ]
  const duas = categories.map((category, i) => ({ id: 300 + i, category, arabic: 'نص اختبار ' + (i + 1) }))
  await page.setViewportSize({ width: 320, height: 844 })
  await page.route(endpoint, (route) =>
    route.fulfill({ headers: cors, json: { success: true, data: { duas } } }),
  )
  await page.goto('/duas')
  const container = page.getByRole('region', { name: 'مكتبة الأدعية' })
  const topics = container.getByRole('group', { name: 'تصنيفات الأدعية' })
  const buttons = topics.getByRole('button')
  await expect(container).toHaveClass(/container--narrow/)
  await expect(buttons).toHaveCount(categories.length + 2)
  await expect(buttons.last()).toHaveText('أدعية أخرى')
  await expect(topics.getByRole('button', { name: 'الكل', exact: true })).toHaveCount(1)
  const rows = await buttons.evaluateAll(
    (items) => new Set(items.map((item) => item.getBoundingClientRect().top)).size,
  )
  expect(rows).toBe(1)
  expect(await topics.evaluate((row) => row.scrollWidth > row.clientWidth)).toBe(true)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  await topics.hover()
  await page.mouse.wheel(-320, 0)
  await expect.poll(() => topics.evaluate((row) => Math.abs(row.scrollLeft))).toBeGreaterThan(0)
  const weather = topics.getByRole('button', { name: 'المطر والرياح' })
  await weather.focus()
  await expect(weather).toBeInViewport()
  await weather.press('Enter')
  await expect(weather).toHaveAttribute('aria-pressed', 'true')
  await expect(container.locator('.dua-text')).toHaveText('نص اختبار 10')
})

test('localizes combined references and supports searching by the Arabic book name', async ({ page }) => {
  const combined = { ...prophetic, reference: 'Sahih al-Bukhari 6346, Sahih Muslim 2730' }
  await page.route(endpoint, (route) =>
    route.fulfill({ headers: cors, json: { success: true, data: { duas: [quran, combined] } } }),
  )
  await page.goto('/duas')
  await page.getByRole('searchbox').fill('صحيح مسلم 2730')
  const card = page.locator('article.dua-card')
  await expect(card).toHaveCount(1)
  await expect(card.getByText('صحيح البخاري 6346، صحيح مسلم 2730')).toBeVisible()
  await card.getByRole('button', { name: 'قراءة الدعاء' }).click()
  await expect(page.getByRole('dialog').getByText('صحيح البخاري 6346، صحيح مسلم 2730')).toBeVisible()
})

test('shows loading and retries after an error', async ({ page }) => {
  let release!: () => void
  const waiting = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route(
    endpoint,
    async (route) => {
      await waiting
      return route.fulfill({ status: 503, headers: cors, json: { success: false } })
    },
    { times: 1 },
  )
  await page.goto('/duas')
  await expect(page.getByRole('status', { name: '' }).filter({ hasText: 'جارٍ تحميل الأدعية' })).toBeVisible()
  release()
  await expect(page.getByRole('alert')).toContainText('تعذّر تحميل الأدعية')
  await page.route(endpoint, (route) => route.fulfill({ headers: cors, json: payload }))
  await page.getByRole('button', { name: 'إعادة المحاولة' }).click()
  await expect(page.locator('article.dua-card')).toHaveCount(2)
})

test('fits the Arabic page and reading dialog at 320, 390, 768 and desktop widths', async ({ page }) => {
  await page.route(endpoint, (route) => route.fulfill({ headers: cors, json: payload }))
  await page.goto('/duas')
  await expect(page.locator('article.dua-card')).toHaveCount(2)
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 })
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(width)
    await page.getByRole('button', { name: 'قراءة الدعاء' }).first().click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    expect((await dialog.boundingBox())!.width).toBeLessThan(width)
    await dialog.getByRole('button', { name: 'إغلاق الدعاء' }).click()
  }
})
