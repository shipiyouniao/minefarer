import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readyChapterTwo } from '../../.native/tests/tests/recollection-helpers.js'
import { MemoryStorage } from '../../.native/tests/tests/helpers.js'
import { StorySession } from '../../.native/tests/src/application/story-session.js'
import { VariantRepository } from '../../.native/tests/src/persistence/variant-repository.js'
import { AdventureStorage } from '../../.native/tests/src/platform/adventure-storage.js'
import { waters } from '../../.native/tests/src/game/pastimes.js'
import { Trail } from '../../.native/tests/src/game/trail.js'
import { Countryside } from '../../.native/tests/src/game/countryside.js'
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.GAME_URL || 'http://127.0.0.1:4173/minefarer/'
const key = 'minefarer.adventure.v1'
const storage = new MemoryStorage()
const repo = new VariantRepository(new AdventureStorage(storage))
const camp = readyChapterTwo(repo)
const story = new StorySession(camp)
assert.ok(story.travelNorthwest())
assert.ok(story.completeRegionalScene('reed-arrival'))
assert.ok(story.completeRegionalScene('ferry-lead'))

const pier = waters.find((s) => s.id === 'quay')
const trail = new Trail(new Countryside())
trail.position = pier.cell
story.saveTrail(trail.checkpoint())
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
try {
  for (const [width, height, language] of [
    [320, 780, 'en'],
    [640, 360, 'ja'],
    [1340, 820, 'zh'],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: true,
      reducedMotion: 'reduce',
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.setDefaultTimeout(9000)
    const slot = base.endsWith('/dev/') ? 'minefarer.dev:' + key : key
    await page.addInitScript(
      ({ slot, value }) => {
        if (!localStorage.getItem(slot)) localStorage.setItem(slot, value)
      },
      { slot, value: storage.getItem(key) },
    )
    await page.goto(base + '?page=story&lang=' + language)
    const target = page.locator('[data-cast="quay"]')
    await target.tap()
    assert.equal(await page.locator('[data-rod]').count(), 0)
    await page.evaluate((slot) => {
      const data = JSON.parse(localStorage.getItem(slot))
      data.story.inventory.hero.pastimes = { angling: 6, tools: ['bamboo'] }
      localStorage.setItem(slot, JSON.stringify(data))
    }, slot)
    await page.reload()
    await target.tap()
    assert.equal(await page.locator('[data-rod]').count(), 1)
    await page.locator('[data-rod=bamboo]').tap()
    const bite = page.locator('.angling .biting')
    await bite.waitFor()
    if (language === 'en') await bite.tap()
    else await page.keyboard.press('Space')
    await page.locator('.pulse .beat').first().waitFor()
    assert.equal(await page.locator('.pulse .beat').count(), 5)
    assert.ok(
      await page.locator('.angling section').evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    )
    await page.keyboard.press('Escape')
    await page.locator('.angling').waitFor({ state: 'detached' })
    await page.locator('.bestiary-control').tap()
    const book = page.locator('.field-bestiary')
    for (const index of [1, 2, 3, 0]) {
      await book.locator('select').selectOption({ index })
      assert.equal(await book.locator('.contents button').count(), [12, 3, 8, 4][index])
    }
    await page.keyboard.press('Escape')
    await target.tap()
    assert.equal(await page.locator('[data-rod]').count(), 1)
    assert.deepEqual(errors, [])
    console.log('Pier, fishing unlock, cast, abort and journal passed', language)
    await page.close()
  }
} finally {
  await browser.close()
}
