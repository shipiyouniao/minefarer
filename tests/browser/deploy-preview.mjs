import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { resolve, extname, sep } from 'node:path'
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE)
const root = resolve('.native/deploy-site')
const server = createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname).replace(
      /^\/minefarer\//,
      '',
    )
    const file = resolve(root, !path || path.endsWith('/') ? `${path}index.html` : path)
    assert.ok(file.startsWith(root + sep))
    const data = await readFile(file)
    res.setHeader(
      'content-type',
      {
        '.html': 'text/html',
        '.js': 'text/javascript',
        '.css': 'text/css',
        '.png': 'image/png',
        '.svg': 'image/svg+xml',
        '.woff2': 'font/woff2',
      }[extname(file)] || 'application/octet-stream',
    )
    res.end(data)
  } catch {
    res.statusCode = 404
    res.end()
  }
})
await new Promise((resolve) => server.listen(4184, '127.0.0.1', resolve))
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  const failures = []
  page.on('pageerror', (e) => failures.push(e.message))
  page.on('response', (r) => {
    if (r.status() >= 400) failures.push(`${r.status()} ${r.url()}`)
  })
  const base = 'http://127.0.0.1:4184/minefarer/'
  const key = 'minefarer.adventure.v1'
  const settings = 'minefarer.field.settings.v1'
  const read = (key) => page.evaluate((key) => localStorage.getItem(key), key)
  const music = page.locator('.field-settings input[name="music"]')
  /** Use the same browser origin for both releases, as on GitHub Pages. */
  async function openSettings(path) {
    await page.goto(base + path + '?page=story&lang=zh')
    const next = page.locator('dialog.story-dialogue[open] [data-story-action="dialogue"]')
    await next.waitFor()
    for (let i = 0; i < 24 && (await next.count()); i++) await next.click()
    await page.locator('[data-field-action="settings"]').click()
  }
  await openSettings('')
  await music.press('Home')
  const stable = await read(key)
  assert.ok(stable)
  assert.equal(JSON.parse(await read(settings)).music, 0)
  await openSettings('dev/')
  assert.notEqual(await music.inputValue(), '0')
  await music.press('End')
  assert.equal(JSON.parse(await read('minefarer.dev:' + settings)).music, 100)
  assert.equal(JSON.parse(await read(settings)).music, 0)
  assert.equal(await read(key), stable)
  assert.ok(await read('minefarer.dev:' + key))
  assert.ok(
    await page
      .locator('link[rel="stylesheet"]')
      .evaluateAll((links) => links.every((l) => l.href.includes('/minefarer/dev/'))),
  )
  assert.deepEqual(failures, [])
  console.log(
    'Production root and /dev/ load with independent saves, settings and no missing assets',
  )
} finally {
  await browser.close()
  server.close()
}
