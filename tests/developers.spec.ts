import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

const socialLinks = [
  ['فيسبوك', 'https://www.facebook.com/profile.php?id=100014188038801&mibextid=ZbWKwL'],
  ['واتساب', 'https://wa.me/201129207984'],
  ['لينكدإن', 'https://www.linkedin.com/in/abdullahabdelsaboor/'],
] as const

test('developer profile fits mobile, tablet and desktop and supports keyboard navigation', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.goto('/developer')
  const main = page.getByRole('main')
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(main.locator(':scope > .page-head').getByRole('heading', { name: 'تعرّف على المطور' })).toBeVisible()
  const card = main.getByRole('article', { name: 'عبدالله عبدالصبور علي' })
  await expect(card.getByText('Full stack developer')).toBeVisible()
  const image = card.getByRole('img', { name: /صورة المطوّر عبدالله عبدالصبور علي/ })
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
  await expect(image).toHaveCSS('object-fit', 'cover')
  await expect(card).toHaveCSS('animation-name', 'none')

  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 850 })
    await expect.poll(() => page.locator('html').evaluate((el) => el.scrollWidth)).toBeLessThanOrEqual(width)
    const bounds = await image.boundingBox()
    expect(bounds).not.toBeNull()
    expect(Math.abs(bounds!.width - bounds!.height)).toBeLessThan(1)
    await image.click()
    const modal = card.getByRole('dialog')
    await expect(modal).toBeVisible()
    expect(await modal.getByRole('img').boundingBox()).toEqual(await modal.boundingBox())
    await page.mouse.click(8, 8)
    await expect(modal).toBeHidden()
  }

  expect(
    (await new AxeBuilder({ page }).include('main').withTags(['wcag2a', 'wcag2aa']).analyze()).violations,
  ).toEqual([])

  await main.getByRole('link', { name: 'الرئيسية', exact: true }).focus()
  await page.keyboard.press('Tab')
  const zoom = card.getByRole('button', { name: /تكبير صورة/ })
  await expect(zoom).toBeFocused()
  const portraitWidth = (await image.boundingBox())!.width
  await page.keyboard.press('Enter')
  const preview = card.getByRole('dialog')
  await expect(preview).toBeVisible()
  await expect(preview.getByRole('button')).toHaveCount(0)
  expect((await preview.getByRole('img').boundingBox())!.width).toBeGreaterThan(portraitWidth)
  await preview.getByRole('img').click()
  await expect(preview).toBeVisible()
  await page.mouse.click(8, 8)
  await expect(preview).toBeHidden()
  await expect(zoom).toBeFocused()
  await zoom.press('Enter')
  await page.keyboard.press('Escape')
  await expect(preview).toBeHidden()
  await expect(zoom).toBeFocused()
  for (const [label, href] of socialLinks) {
    await page.keyboard.press('Tab')
    const link = card.getByRole('link', { name: label, exact: true })
    await expect(link).toBeFocused()
    await expect(link).toHaveAttribute('href', href)
    await expect(link).toHaveAttribute('target', '_blank')
  }
  const contact = main.getByRole('link', { name: 'تواصل معنا', exact: true })
  await page.keyboard.press('Tab')
  await expect(contact).toBeFocused()
  await expect(contact).toHaveAttribute('href', '/contact')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/contact$/)
  expect(errors).toEqual([])
})

test('keeps the developer content available when the portrait cannot load', async ({ page }) => {
  await page.route('**/images/developerName%20%20.PNG', (route) => route.abort())
  await page.goto('/developer')
  const card = page.getByRole('article', { name: 'عبدالله عبدالصبور علي' })
  await expect(card.locator('.developer-profile__portrait .fa-user')).toBeVisible()
  await expect(card.getByRole('img')).toHaveCount(0)
  await expect(card.getByRole('link')).toHaveCount(socialLinks.length)
})
