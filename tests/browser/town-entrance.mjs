import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readyChapterTwo } from '../../.native/tests/tests/recollection-helpers.js'
import { MemoryStorage } from '../../.native/tests/tests/helpers.js'
import { StorySession } from '../../.native/tests/src/application/story-session.js'
import { VariantRepository } from '../../.native/tests/src/persistence/variant-repository.js'
import { AdventureStorage } from '../../.native/tests/src/platform/adventure-storage.js'

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.GAME_URL || 'http://127.0.0.1:5173/minefarer/'
const storage = new MemoryStorage()
const camp = readyChapterTwo(new VariantRepository(new AdventureStorage(storage)))
const story = new StorySession(camp)
assert.ok(story.travelNorthwest())
assert.ok(story.completeRegionalScene('reed-arrival'))
assert.ok(story.completeRegionalScene('ferry-lead'))
assert.ok(story.moveCamp(50))

const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
try {
  for (const [width, height] of [
    [320, 780],
    [640, 360],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: true,
      reducedMotion: 'reduce',
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    const key = 'minefarer.adventure.v1'
    await page.addInitScript(
      ({ key, save }) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, save)
      },
      { key: base.endsWith('/dev/') ? 'minefarer.dev:' + key : key, save: storage.getItem(key) },
    )
    await page.goto(base + '?page=story&lang=zh')
    const stage = page.locator('[data-story-campaign]')
    await page.locator('[data-district="reed-camp"]').waitFor()
    assert.ok(await stage.isVisible())

    // Real taps fail if the second row of the dock obscures the town directory.
    await page.locator('[data-district]').tap()
    await page.locator('[data-trade="forge"]').tap()
    await page.locator('[data-talk="forge"]').tap()
    assert.ok(!(await stage.isVisible()))
    await page.locator('[data-gear="knife"]').tap()
    await page.reload()
    await page.locator('.field-surface canvas').first().waitFor()
    const original = await page.locator('.field-surface canvas').first().elementHandle()
    await page.locator('.traveler-sheet').tap()
    const preview = page.locator('.gear-portrait canvas')
    await preview.waitFor()
    assert.ok(
      await preview.evaluate((el, original) => el === original && el.clientHeight > 75, original),
    )
    assert.ok(
      await page.locator('.gear-sheet').evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    )
    await page.locator('.gear-portrait button').last().tap()
    const knife = page.locator('[data-gear="knife"]')
    await knife.tap()
    assert.equal(await page.locator('.worn [data-gear="knife"]').count(), 0)
    await knife.tap()
    assert.ok(await preview.evaluate((el, original) => el === original, original))
    assert.equal(await page.locator('.worn [data-gear="knife"]').count(), 1)
    await page.keyboard.press('Escape')
    await page.locator('.gear-sheet').waitFor({ state: 'detached' })
    assert.ok(await original.evaluate((el) => el.isConnected && !!el.closest('.field-surface')))
    assert.equal(await page.locator('.boardStill').count(), 0)
    await original.dispose()
    await page.locator('.city-actions button:last-child').tap()
    await page.locator('.field-steps[data-outside]').waitFor({ state: 'attached' })
    assert.ok(!(await stage.isVisible()))
    await page.locator('[data-story-cell="50"]').press('Enter')
    await stage.waitFor()
    assert.deepEqual(errors, [])
    await page.close()
    console.log(
      `Town directory, smithy, gear restore and stage return passed at ${width}×${height}`,
    )
  }
} finally {
  await browser.close()
}
