import { expect, test } from '@playwright/test'

const cover = 'https://d1.islamhouse.com/test-cover.webp'
const pdf = 'https://d1.islamhouse.com/test-book.pdf'
const book = {
  id: '111',
  title: 'كتاب تجريبي',
  author: 'مؤلف تجريبي',
  description: 'وصف تجريبي للكتاب',
  image: cover,
  files: [{ label: 'الكتاب الكامل', size: '', url: pdf }],
}
const unavailable = { ...book, id: '222', title: 'كتاب بلا ملف', description: '', image: null, files: [] }

test('shows the book list, handles missing assets and opens details and reader', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.route(cover, (route) => route.abort())
  let pausePdf = false
  let releasePdf!: () => void
  const waitForPdf = new Promise<void>((resolve) => {
    releasePdf = resolve
  })
  await page.route(pdf, async (route) => {
    if (pausePdf) await waitForPdf
    return route.abort()
  })
  await page.route('**/api/books?**', (route) => {
    const params = new URL(route.request().url()).searchParams
    const id = params.get('id')
    if (id) return route.fulfill({ json: id === '111' ? book : unavailable })
    const query = params.get('q')
    const items = query === 'لا نتائج' ? [] : params.get('page') === '2' ? [unavailable] : [book]
    return route.fulfill({ json: { items, pages: 2 } })
  })
  await page.goto('/')
  await page.locator('.bottom-nav').getByRole('button', { name: 'المزيد' }).click()
  await page.getByRole('navigation', { name: 'أقسام الموقع' }).getByRole('link', { name: 'الكتب', exact: true }).click()
  await expect(page).toHaveURL(/\/books$/)
  await expect(page.getByRole('img', { name: 'غلاف كتاب كتاب تجريبي' })).toHaveClass('book__cover-fallback')
  await page.getByRole('button', { name: 'الصفحة التالية' }).click()
  await expect(page.getByRole('button', { name: 'تحميل', exact: true })).toHaveCount(0)
  await page.getByRole('link', { name: 'التفاصيل', exact: true }).click()
  await expect(
    page.getByText('لا يوفر المصدر ملفًا للقراءة داخل الموقع أو رابط تحميل لهذا الكتاب.'),
  ).toBeVisible()
  await page.getByRole('link', { name: 'رجوع إلى الكتب' }).click()
  const doctrine = page.getByRole('button', { name: 'العقيدة', exact: true })
  const filtered = page.waitForRequest((request) => {
    const url = new URL(request.url())
    return url.pathname === '/api/books' && url.searchParams.get('category') === 'doctrine'
  })
  await doctrine.click()
  await filtered
  await expect(doctrine).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('searchbox').fill('لا نتائج')
  await expect(page.getByRole('heading', { name: 'لا توجد كتب مطابقة في هذه الصفحة' })).toBeVisible()
  await page.getByRole('searchbox').fill('مؤلف')
  pausePdf = true
  await page.getByRole('link', { name: 'قراءة', exact: true }).click()
  await expect(page.locator('.book-pdf__placeholder').first()).toBeVisible()
  releasePdf()
  await expect(page.getByText('تعذّر عرض ملف PDF داخل الموقع.')).toBeVisible()
  await expect(page.getByRole('link', { name: 'فتح الملف لدى المصدر' })).toHaveAttribute('href', pdf)
})

test('shows a skeleton while loading the list and replaces the cover placeholder after the image loads', async ({
  page,
}) => {
  let releaseList!: () => void
  let releaseCover!: () => void
  const waitForList = new Promise<void>((resolve) => {
    releaseList = resolve
  })
  const waitForCover = new Promise<void>((resolve) => {
    releaseCover = resolve
  })
  await page.route('**/api/books?**', async (route) => {
    await waitForList
    return route.fulfill({ json: { items: [book, unavailable], pages: 1 } })
  })
  await page.route(cover, async (route) => {
    await waitForCover
    return route.fulfill({
      contentType: 'image/gif',
      body: Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64'),
    })
  })
  await page.goto('/books')
  const grid = page.getByRole('region', { name: 'نتائج الكتب' })
  await expect(grid).toHaveAttribute('aria-busy', 'true')
  const skeletonCard = grid.locator('.book-skeleton').first()
  await expect(skeletonCard.locator('.media-card-skeleton__cover')).toBeVisible()
  await expect(skeletonCard.locator('.media-card-skeleton__action')).toBeVisible()
  releaseList()
  const article = grid.locator('article').first()
  await expect(article.locator('.book__cover-loading')).toBeVisible()
  expect(
    await article.locator('.book__cover-loading').evaluate((overlay) => {
      const area = overlay.parentElement!.getBoundingClientRect()
      const skeleton = overlay.getBoundingClientRect()
      return skeleton.width === area.width && skeleton.height === area.height
    }),
  ).toBe(true)
  await expect(article.locator('img')).toBeHidden()
  releaseCover()
  await expect(article.getByRole('img', { name: 'غلاف كتاب كتاب تجريبي' })).toBeVisible()
  await expect(article.locator('img')).toHaveCSS('object-fit', 'cover')
  await expect(article.locator('.book__cover-loading')).toHaveCount(0)
  await expect(article.locator('canvas')).toHaveCount(0)
  for (const [width, columns] of [[320, 1], [360, 1], [390, 1], [430, 1], [640, 2], [768, 3], [1024, 3], [1440, 4]]) {
    await page.setViewportSize({ width, height: 800 })
    expect(await grid.evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(' ').length)).toBe(columns)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    for (const child of await article.locator('.book__cover, .book__body, .book__actions .btn').all()) {
      const card = (await article.boundingBox())!
      const bounds = (await child.boundingBox())!
      expect(bounds.x).toBeGreaterThanOrEqual(card.x)
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(card.x + card.width)
    }
    const dimensions = await grid.locator('article .book__cover').evaluateAll((covers) =>
      covers.map((element) => {
        const { width, height } = element.getBoundingClientRect()
        return [width, height]
      }),
    )
    expect(dimensions).toHaveLength(2)
    expect(dimensions[0][0]).toBeCloseTo(dimensions[1][0], 1)
    expect(dimensions[0][1]).toBeCloseTo(dimensions[1][1], 1)
    expect(dimensions[0][1] / dimensions[0][0]).toBeCloseTo(4.6 / 4, 2)
    expect(await article.locator('img').boundingBox()).toEqual(
      await article.locator('.book__cover').boundingBox(),
    )
  }
})

function firstPagePdf() {
  const drawing = '1 0 0 rg 0 0 100 160 re f'
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 100 160] /Resources << >> /Contents 4 0 R >>',
    '<< /Length ' + drawing.length + ' >>\nstream\n' + drawing + '\nendstream',
  ]
  let body = '%PDF-1.4\n'
  const offsets = objects.map((object, index) => {
    const offset = body.length
    body += index + 1 + ' 0 obj\n' + object + '\nendobj\n'
    return offset
  })
  const start = body.length
  body += 'xref\n0 5\n0000000000 65535 f \n'
  body += offsets.map((offset) => String(offset).padStart(10, '0') + ' 00000 n \n').join('')
  return Buffer.from(body + 'trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n' + start + '\n%%EOF')
}

test('renders the first PDF page when the official cover is missing', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  let releasePdf!: () => void
  const waitForPdf = new Promise<void>((resolve) => {
    releasePdf = resolve
  })
  await page.route('**/api/books?**', (route) =>
    route.fulfill({ json: { items: [{ ...book, image: null }], pages: 1 } }),
  )
  await page.route(pdf, async (route) => {
    await waitForPdf
    return route.fulfill({
      contentType: 'application/pdf',
      headers: { 'access-control-allow-origin': '*' },
      body: firstPagePdf(),
    })
  })
  await page.goto('/books')
  await expect(page.locator('article .book__cover-loading')).toBeVisible()
  releasePdf()
  const canvas = page.locator('article canvas')
  await expect(canvas).toBeVisible()
  await expect(canvas).toHaveCSS('object-fit', 'cover')
  expect(await canvas.boundingBox()).toEqual(await page.locator('article .book__cover').boundingBox())
  expect(
    await canvas.evaluate((element: HTMLCanvasElement) =>
      Array.from(element.getContext('2d')!.getImageData(10, 10, 1, 1).data),
    ),
  ).toEqual([255, 0, 0, 255])
  await expect(page.locator('article .book__cover-loading')).toHaveCount(0)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'تحميل', exact: true }).click()
  expect((await download).suggestedFilename()).toBe('كتاب تجريبي.pdf')
})

test('shows the rate limit and retries the same request', async ({ page }) => {
  let calls = 0
  await page.route('**/api/books?**', (route) => {
    calls++
    return calls === 1
      ? route.fulfill({ status: 429, json: { error: 'rateLimited' } })
      : route.fulfill({ json: { items: [], pages: 0 } })
  })
  await page.goto('/books')
  await expect(page.getByText('بلغت خدمة الكتب حد الطلبات. حاول مرة أخرى بعد قليل.')).toBeVisible()
  await page.getByRole('button', { name: 'إعادة المحاولة' }).click()
  await expect(page.getByRole('heading', { name: 'لا توجد كتب مطابقة في هذه الصفحة' })).toBeVisible()
})

test('distinguishes a broken deployment route from a missing book', async ({ page }) => {
  await page.route('**/api/books?**', (route) =>
    new URL(route.request().url()).searchParams.get('id')
      ? route.fulfill({ status: 404, json: { error: 'notFound' } })
      : route.fulfill({ status: 500, contentType: 'text/plain', body: 'FUNCTION_INVOCATION_FAILED' }),
  )
  await page.goto('/books')
  await expect(page.getByText('خدمة الكتب غير متاحة على خادم الموقع حاليًا.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'إعادة المحاولة' })).toBeVisible()
  await page.goto('/books/111')
  await expect(page.getByText('هذا الكتاب غير متاح حاليًا.')).toBeVisible()
})
