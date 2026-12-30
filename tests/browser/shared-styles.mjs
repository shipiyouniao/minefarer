import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright')
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
const base = process.env.GAME_URL || 'http://127.0.0.1:4173/minefarer/'
try {
  for (const width of [320, 390, 800, 1050, 1440, 3840])
    for (const language of ['zh', 'en', 'ja']) {
      const page = await browser.newPage({
        viewport: { width, height: 950 },
        reducedMotion: 'reduce',
      })
      await page.goto(`${base}?ruleset=classic&lang=${language}`)
      const styles = await page.evaluate(() => {
        const box = (selector) => document.querySelector(selector).getBoundingClientRect()
        const options = box('.difficulty-tabs'),
          head = box('.free-header'),
          nav = box('.free-header nav'),
          title = box('.free-header h1')
        return {
          inside:
            head.left >= 0 &&
            head.right <= innerWidth &&
            options.left >= 0 &&
            options.right <= innerWidth,
          separate:
            options.top >= head.bottom ||
            (options.left >= title.right && options.right <= nav.left),
          overflow: document.documentElement.scrollWidth > innerWidth,
        }
      })
      assert.deepEqual(
        styles,
        { inside: true, separate: true, overflow: false },
        JSON.stringify({ width, language, styles }),
      )
      await page.locator('[data-display]').click()
      assert.equal(
        await page.locator('.field-settings select[name=language]').inputValue(),
        language,
      )
      await page.keyboard.press('Escape')
      assert.equal(await page.locator('.field-settings').isVisible(), false)
      if (width > 650) {
        await page.locator('[data-action="records"]').click()
        const eyebrow = page.locator('dialog[open] .eyebrow')
        assert.equal(await eyebrow.evaluate((e) => getComputedStyle(e).fontSize), '9px')
        assert.equal(await eyebrow.evaluate((e) => getComputedStyle(e).marginBottom), '17px')
        await page.keyboard.press('Escape')
      }
      await page.close()
    }
  console.log(
    'Shared UI: six widths, three locales, responsive geometry, settings and dialog typography passed.',
  )
} finally {
  await browser.close()
}
