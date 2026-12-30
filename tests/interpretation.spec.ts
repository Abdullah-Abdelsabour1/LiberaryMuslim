import { expect, test } from '@playwright/test'
import chapter from './fixtures/1.json' with { type: 'json' }

const commentary = 'https://api.quranpedia.net/v2/ayahs/**'
const headers = { 'access-control-allow-origin': '*' }
function response(address: string, id: number, text: string) {
  return { headers, json: { data: { key: address, tafsirs: [{ id, language: 'ar', text }] } } }
}

test.beforeEach(async ({ page }) => {
  await page.route('**/v1/surah/*', (route) => {
    const number = Number(new URL(route.request().url()).pathname.split('/').at(-1))
    const ayahs =
      number === 1
        ? chapter.data.ayahs
        : chapter.data.ayahs.map((ayah, index) =>
            index === 0 ? { ...ayah, text: chapter.data.ayahs[1].text } : ayah,
          )
    return route.fulfill({ headers, json: { data: { ...chapter.data, number, ayahs } } })
  })
})

test('requests tafsir on demand, serves it immediately from disk and recovers after a failure', async ({
  page,
}) => {
  let requests = 0
  const addresses: string[] = []
  let fail = false
  let release = () => {}
  const held = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route(commentary, async (route) => {
    requests += 1
    const url = new URL(route.request().url())
    const address = url.pathname.split('/').at(-1) ?? ''
    addresses.push(address)
    expect(url.searchParams.get('tafsirs')).toBe('136')
    if (fail) {
      await held
      return route.fulfill({ headers, status: 503, json: { error: 'offline' } })
    }
    return route.fulfill(response(address, 136, '<p>النص من المصدر</p><script>unexpected</script>'))
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/quran/read?id=1')
  const ayah = page.getByRole('button', { name: 'عرض تفسير الآية ١', exact: true })
  const dialog = page.getByRole('dialog')
  await expect(ayah).toBeVisible()
  expect(requests).toBe(0)
  await ayah.click()
  await expect(dialog.locator('.content')).toHaveText('النص من المصدر')
  await page.keyboard.press('Escape')
  await ayah.press('Enter')
  await expect(dialog.locator('.content')).toHaveText('النص من المصدر')
  expect(requests).toBe(1)

  await page.evaluate(() => {
    const key = 'tafsir:v1:quranpedia:Ibnkather:1:1'
    const saved = JSON.parse(localStorage.getItem(key) ?? '{}')
    localStorage.setItem(key, JSON.stringify({ ...saved, savedAt: Date.now() - 8 * 86400000 }))
  })
  fail = true
  await page.reload()
  try {
    await ayah.click()
    await expect(dialog.locator('.content')).toHaveText('النص من المصدر')
    await expect.poll(() => requests).toBe(2)
  } finally {
    release()
  }
  await expect(dialog).toContainText('نسخة التفسير المحفوظة')
  fail = false
  await dialog.getByRole('button', { name: 'إعادة المحاولة' }).click()
  await expect(dialog.locator('.content')).toHaveText('النص من المصدر')
  expect(requests).toBe(3)
  expect(await page.locator('html').evaluate((element) => element.scrollWidth)).toBe(390)

  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'عرض تفسير الآية ٢', exact: true }).click()
  await expect.poll(() => addresses.filter((address) => address === '1:3').length).toBe(1)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'عرض تفسير الآية ٣', exact: true }).click()
  await expect(dialog.locator('.content')).toHaveText('النص من المصدر')
  expect(addresses.filter((address) => address === '1:3')).toHaveLength(1)
})

test('does not apply superseded tafsir responses when switching edition or surah', async ({ page }) => {
  const failed: string[] = []
  page.on('requestfailed', (request) => {
    if (request.url().includes('api.quranpedia.net')) failed.push(request.url())
  })
  let release = () => {}
  const held = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route(commentary, async (route) => {
    const url = new URL(route.request().url())
    const address = url.pathname.split('/').at(-1) ?? ''
    const id = Number(url.searchParams.get('tafsirs'))
    if (address === '1:1' && id === 136) await held
    if (address === '2:1') return route.fulfill({ headers, json: { data: { key: address, tafsirs: [] } } })
    return route.fulfill(response(address, id, 'تفسير ' + id + ' الآية ' + address))
  })

  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/quran/read?id=1')
  const ayah = page.getByRole('button', { name: 'عرض تفسير الآية ١', exact: true })
  const dialog = page.getByRole('dialog')
  const started = page.waitForRequest('**/ayahs/1:1?tafsirs=136')
  try {
    await ayah.click()
    await started
    await expect(dialog.locator('.skeleton')).toHaveCount(3)
    await dialog.getByLabel('اختر التفسير').selectOption('sa3dy')
    await expect(dialog.locator('.content')).toHaveText('تفسير 3 الآية 1:1')
    await expect.poll(() => failed.some((url) => url.includes('tafsirs=136'))).toBe(true)
  } finally {
    release()
  }

  await dialog.getByLabel('اختر التفسير').selectOption({ label: 'التفسير الميسر' })
  await expect(dialog.locator('.content')).toHaveText('تفسير 2012 الآية 1:1')
  await dialog.getByLabel('اختر التفسير').selectOption({ label: 'المختصر في تفسير القرآن الكريم' })
  await expect(dialog.locator('.content')).toHaveText('تفسير 2003 الآية 1:1')

  await page.keyboard.press('Escape')
  await page.getByRole('link', { name: 'السورة التالية' }).click()
  await expect(page).toHaveURL(/id=2$/)
  await ayah.click()
  await dialog.getByLabel('اختر التفسير').selectOption('sa3dy')
  await expect(dialog).toContainText('لا يتوفر نص لهذا التفسير')
  await expect(dialog.getByRole('button', { name: 'إعادة المحاولة' })).toBeVisible()
})
