import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

async function chooseRiyadh(page: Page) {
  await page.getByRole('button', { name: 'اختيار الموقع يدويًا' }).click()
  await page.getByLabel('خط العرض').fill('٢٤٫٧١٣٦')
  await page.getByLabel('خط الطول').fill('٤٦٫٦٧٥٣')
  await page.getByRole('button', { name: 'احسب اتجاه القبلة' }).press('Enter')
}

test('production icons and client navigation to the Qibla page', async ({ page, request }) => {
  await page.route('https://**/*', (route) => route.abort())
  await page.goto('/')
  const icon = page.locator('link[rel="icon"]')
  await expect(icon).toHaveCount(1)
  await expect(icon).toHaveAttribute('href', /\/images\/favicon\.svg\?v=1$/)
  for (const [rel, mime] of [
    ['icon', 'image/svg+xml'],
    ['apple-touch-icon', 'image/png'],
  ]) {
    const href = await page.locator(`link[rel="${rel}"]`).getAttribute('href')
    const asset = await request.get(href!)
    expect(asset.ok()).toBe(true)
    expect(asset.headers()['content-type']).toContain(mime)
  }
  const documentLoads: string[] = []
  page.on('request', (entry) => {
    if (entry.resourceType() === 'document') documentLoads.push(entry.url())
  })
  await page.getByRole('button', { name: 'المزيد', exact: true }).first().click()
  await page.getByRole('dialog').getByRole('link', { name: 'اتجاه القبلة' }).click()
  await expect(page).toHaveURL(/\/qibla$/)
  await expect(page).toHaveTitle('اتجاه القبلة | مكتبة المسلم')
  expect(documentLoads).toEqual([])
  await page.reload()
  await expect(page.getByRole('heading', { name: 'اتجاه القبلة', level: 1 })).toBeVisible()
  await expect(icon).toHaveAttribute('href', /\/images\/favicon\.svg\?v=1$/)
  await page.getByRole('button', { name: 'المزيد', exact: true }).first().click()
  await expect(page.getByRole('dialog').getByRole('link', { name: 'اتجاه القبلة' })).toHaveAttribute(
    'aria-current',
    'page',
  )
})

test('mobile RTL, keyboard entry and accessible offline static result', async ({ page, context }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await page.goto('/qibla')
  await page.getByRole('button', { name: 'اختيار الموقع يدويًا' }).press('Enter')
  await page.getByRole('button', { name: 'احسب اتجاه القبلة' }).press('Enter')
  await expect(page.getByLabel('خط العرض')).toBeFocused()
  await expect(page.getByLabel('خط العرض')).toHaveAttribute('aria-invalid', 'true')
  await page.getByRole('button', { name: 'اختيار الموقع يدويًا' }).press('Enter')
  await context.setOffline(true)
  await chooseRiyadh(page)
  await expect(page.getByText('جنوب غرب', { exact: true })).toBeVisible()
  await expect(page.getByText('قراءة ثابتة', { exact: true })).toBeVisible()
  await expect(page.getByText('أنت باتجاه القبلة تقريبًا')).toHaveCount(0)
  expect(await page.locator('html').evaluate((html) => html.scrollWidth <= html.clientWidth)).toBe(true)
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await context.setOffline(false)
  const result = await new AxeBuilder({ page })
    .include('main')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(result.violations).toEqual([])
})

test('device location is requested on demand and can be refreshed', async ({ page, context }) => {
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({ latitude: 24.7136, longitude: 46.6753, accuracy: 12 })
  await page.goto('/qibla')
  await expect(page.getByRole('heading', { name: 'تفاصيل الاتجاه' })).toHaveCount(0)
  await page.getByRole('button', { name: 'تحديد موقعي' }).click()
  await expect(page.getByText('دقة تحديد الموقع', { exact: true }).locator('..')).toContainText('١٢ م')
  await context.setGeolocation({ latitude: 51.5074, longitude: -0.1278, accuracy: 24 })
  await page.getByRole('button', { name: 'تحديث الموقع' }).click()
  await expect(page.getByText('دقة تحديد الموقع', { exact: true }).locator('..')).toContainText('٢٤ م')
  await expect(page.getByText('جنوب شرق', { exact: true })).toBeVisible()
})

test('only an explicitly saved location is restored and it can be forgotten', async ({ page }) => {
  await page.goto('/qibla')
  await chooseRiyadh(page)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'تفاصيل الاتجاه' })).toHaveCount(0)
  await chooseRiyadh(page)
  await page.getByRole('button', { name: 'حفظ الموقع على هذا الجهاز' }).click()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'تفاصيل الاتجاه' })).toBeVisible()
  await page.getByRole('button', { name: 'حذف الموقع المحفوظ' }).click()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'تفاصيل الاتجاه' })).toHaveCount(0)
})

for (const [code, message] of [
  [1, 'لم يُسمح بالوصول إلى الموقع'],
  [2, 'تعذّر الحصول على الموقع'],
  [3, 'انتهت مهلة تحديد الموقع'],
] as const) {
  test(`location error ${code} keeps manual entry available`, async ({ page }) => {
    await page.addInitScript((code: number) => {
      navigator.geolocation.getCurrentPosition = (_success, reject) => {
        setTimeout(
          () => reject?.({ code, message: '', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 }),
          50,
        )
      }
    }, code)
    await page.goto('/qibla')
    await page.getByRole('button', { name: 'تحديد موقعي' }).click()
    await expect(page.getByRole('alert')).toContainText(message)
    await chooseRiyadh(page)
    await expect(page.getByRole('heading', { name: 'تفاصيل الاتجاه' })).toBeVisible()
    await expect(page.getByRole('alert')).toHaveCount(0)
  })
}

for (const mode of ['denied', 'unsupported'] as const) {
  test(`static compass is available with ${mode} orientation`, async ({ page }) => {
    await page.addInitScript((mode: string) => {
      if (mode === 'denied')
        Object.defineProperty(DeviceOrientationEvent, 'requestPermission', { value: async () => 'denied' })
      else Object.defineProperty(window, 'DeviceOrientationEvent', { value: undefined })
    }, mode)
    await page.goto('/qibla')
    await chooseRiyadh(page)
    await page.getByRole('button', { name: 'تفعيل البوصلة' }).click()
    await expect(
      page.getByText(
        mode === 'denied' ? 'لم يُسمح بالوصول إلى مستشعر الاتجاه.' : 'هذا المتصفح لا يدعم مستشعر الاتجاه.',
      ),
    ).toBeVisible()
    await expect(page.getByText('قراءة ثابتة', { exact: true })).toBeVisible()
    await expect(page.getByText('أنت باتجاه القبلة تقريبًا')).toHaveCount(0)
  })
}

test('magnetic readings require correction and invalid readings fall back to static', async ({ page }) => {
  await page.clock.install()
  await page.addInitScript(() => {
    const ignoreDesktopSensor = (event: Event) => {
      if (event.isTrusted) event.stopImmediatePropagation()
    }
    window.addEventListener('deviceorientation', ignoreDesktopSensor, true)
    window.addEventListener('deviceorientationabsolute', ignoreDesktopSensor, true)
  })
  await page.goto('/qibla')
  await chooseRiyadh(page)
  await page.getByRole('button', { name: 'تفعيل البوصلة' }).click()
  await expect(page.getByText('بانتظار قراءة مستشعر الاتجاه…')).toBeVisible()
  await page.evaluate(() => {
    const event = new DeviceOrientationEvent('deviceorientation', { beta: 0, gamma: 0 })
    Object.defineProperties(event, {
      webkitCompassHeading: { value: 239 },
      webkitCompassAccuracy: { value: 3 },
    })
    window.dispatchEvent(event)
    window.dispatchEvent(new DeviceOrientationEvent('deviceorientationabsolute', { absolute: true }))
  })
  await expect(page.getByText('قراءة ثابتة', { exact: true })).toBeVisible()
  await expect(page.getByText('أنت باتجاه القبلة تقريبًا')).toHaveCount(0)
  await page.getByLabel('الانحراف المغناطيسي المحلي').fill('٥')
  await expect(page.getByText('بوصلة نشطة', { exact: true })).toBeVisible()
  await expect(page.getByText('أنت باتجاه القبلة تقريبًا')).toBeVisible()
  await page.clock.fastForward(4100)
  await expect(page.getByText('بوصلة نشطة', { exact: true })).toBeVisible()
  await page.evaluate(() => {
    const event = new DeviceOrientationEvent('deviceorientation', { beta: 0, gamma: 0 })
    Object.defineProperty(event, 'webkitCompassHeading', { value: -1 })
    window.dispatchEvent(event)
  })
  await expect(page.getByText('قراءة ثابتة', { exact: true })).toBeVisible()
  await expect(page.getByText('أنت باتجاه القبلة تقريبًا')).toHaveCount(0)
})
