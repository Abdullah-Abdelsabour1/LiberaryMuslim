import { chromium } from '@playwright/test'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const [oldSite, newSite, dir] = process.argv.slice(2)
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM })
const data = {
  athkar: '/athkar/',
  NameOfAllah: '/NameOfAllah/',
  government: '/government/',
  timings: '/timingsByCity',
  verse: '/ayah/',
  1: '/surah/1',
  surah: '/surah',
  Ibnkather: '/Ibnkather/',
  reader: '&reciter=1',
  readers: '/reciters?',
  suwar: '/suwar',
}
const pages = {
  index: '#dvText',
  adkkar: '.counter',
  Names_Of_Allah: '.name-card',
  swarNames: '.surah-card',
  moshaf_and_Tafsier: '.Ayah',
  prayerTiming: '.prayer-box',
  quraanAudio: '#choose__reciters option:nth-child(2)',
}
const errors = []
for (const [file, selector] of Object.entries(pages)) {
  const captures = []
  for (const site of [oldSite, newSite]) {
    const p = await browser.newPage({
      viewport: { width: 390, height: 844 },
      timezoneId: 'Asia/Riyadh',
      reducedMotion: 'reduce',
    })
    p.on('pageerror', (e) => errors.push([file, e.message]))
    p.on('console', (m) => {
      if (m.type() === 'error' && !m.text().includes('Failed to load'))
        errors.push([file, m.text().slice(0, 120)])
    })
    await p.clock.setFixedTime(new Date('2026-12-23T10:05:05Z'))
    let resume
    const wait = new Promise((r) => {
      resume = r
    })
    await p.route('**/*', async (r) => {
      const u = r.request().url()
      if (u.startsWith(site)) return r.continue()
      const headers = { 'access-control-allow-origin': '*' }
      if (u.includes('font-awesome/6.4.2/'))
        return r.fulfill({
          path: 'node_modules/@fortawesome/fontawesome-free/' + u.split('6.4.2/')[1],
          headers,
        })
      const key = Object.keys(data).find((k) => u.includes(data[k]))
      if (!key) return r.abort()
      await wait
      return r.fulfill({ path: dir + '/' + key, contentType: 'application/json', headers })
    })
    const out = {}
    const snap = async (name, fullPage = false) => {
      await p.waitForTimeout(350)
      out[name] = await p.screenshot({ fullPage, animations: 'disabled' })
      out[name + '-text'] = (await p.locator('main').innerText()).replace(/\s+/g, ' ').trim()
    }
    await p.goto(site + '/' + file + '.html' + (file === 'moshaf_and_Tafsier' ? '?id=1' : ''))
    await p.evaluate(() => document.fonts.ready)
    await snap('loading')
    resume()
    try {
      const loaded = file === 'quraanAudio' && site === newSite
        ? p.getByRole('button', { name: 'اختيار قارئ' })
        : p.locator(selector).first()
      await loaded.waitFor({ state: 'attached', timeout: 4500 })
      if (file === 'index')
        await p.waitForFunction(() => document.getElementById('dvText').textContent.length > 0, null, {
          timeout: 3000,
        })
      await p.waitForTimeout(1100)
      await snap('mobile', true)
      await p.setViewportSize({ width: 1280, height: 844 })
      await snap('desktop', true)
      if (file === 'moshaf_and_Tafsier') {
        await p.locator('.Ayah').first().click()
        await p.waitForFunction(
          () => document.querySelector('#tafser .content').textContent.length > 10,
          null,
          { timeout: 5000 },
        )
        await snap('tafsir')
      }
      if (file === 'adkkar') {
        await p.locator('.counter').first().click()
        await snap('count')
        await p.getByRole('tab').nth(1).click()
        await snap('tab')
      }
      if (file === 'index') {
        await p.locator('#dcDone').click()
        await p.locator('.dq-opt').first().click()
        await p.locator('.dhb-prayer').first().click()
        await snap('progress', true)
      }
      if (file === 'quraanAudio') {
        if (site === newSite) {
          await p.getByRole('button', { name: 'اختيار قارئ' }).click()
          await p.getByRole('button', { name: 'إبراهيم الأخضر' }).click()
          await p.getByRole('button', { name: 'تشغيل سورة الفاتحة' }).waitFor({ timeout: 3000 })
        } else {
          await p.locator('#choose__reciters').selectOption('1')
          await p.locator('#choose__Surah option:nth-child(2)').waitFor({ state: 'attached', timeout: 3000 })
        }
        await snap('selection')
      }
      if (file === 'swarNames' || file === 'Names_Of_Allah') {
        await p.locator('main input').fill(file === 'swarNames' ? 'الفاتحة' : 'الرحمن')
        await snap('search', true)
      }
    } catch (e) {
      errors.push([file, site, e.message.slice(0, 180)])
    }
    captures.push(out)
    await p.close()
  }
  for (const k of Object.keys(captures[0])) {
    const [a, b] = captures.map((x) => x[k])
    if (typeof a === 'string') {
      if (a !== b) {
        const i = [...a].findIndex((c, j) => b?.[j] !== c)
        console.log(
          'TEXT',
          file,
          k,
          i,
          a.slice(Math.max(0, i - 20), i + 45),
          b?.slice(Math.max(0, i - 20), i + 45),
        )
      }
    } else {
      console.log(file, k, !!b && a.equals(b))
      if (b && !a.equals(b)) {
        fs.writeFileSync(dir + '/' + file + k + '-old.png', a)
        fs.writeFileSync(dir + '/' + file + k + '-new.png', b)
      }
    }
  }
}
await browser.close()
console.log(errors)
assert.equal(errors.length, 0)
