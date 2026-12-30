import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readyChapterTwo } from '../../.native/tests/tests/recollection-helpers.js'
import { MemoryStorage } from '../../.native/tests/tests/helpers.js'
import { StorySession } from '../../.native/tests/src/application/story-session.js'
import { VariantRepository } from '../../.native/tests/src/persistence/variant-repository.js'
import { AdventureStorage } from '../../.native/tests/src/platform/adventure-storage.js'
import { recordStoryFacts } from '../../.native/tests/src/game/story-quests.js'

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.GAME_URL || 'http://127.0.0.1:4173/minefarer/'
const rawKey = 'minefarer.adventure.v1'
const key = base.endsWith('/dev/') ? 'minefarer.dev:' + rawKey : rawKey
const storage = new MemoryStorage()
const repo = new VariantRepository(new AdventureStorage(storage))
const camp = readyChapterTwo(repo)
const story = new StorySession(camp)
assert.ok(story.travelNorthwest())
assert.ok(story.completeRegionalScene('reed-arrival'))
assert.ok(story.completeRegionalScene('ferry-lead'))
camp.saveStory(
  recordStoryFacts(camp.story, [
    'ferry-channel-cleared',
    'wreck-rumor',
    'wreck-silenced',
    'recollection-awakened',
  ]),
)
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
try {
  for (const [ferry, lang, width, height] of [
    [false, 'zh', 1280, 780],
    [true, 'en', 375, 750],
    [false, 'ja', 680, 360],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: true,
      reducedMotion: 'reduce',
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.setDefaultTimeout(7600)
    await page.addInitScript(
      ({ key, value }) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, value)
      },
      { key, value: storage.getItem(rawKey) },
    )
    await page.goto(base + '?page=story&lang=' + lang)
    const q = (s) => page.locator(s)
    const read = () =>
      page.evaluate((k) => JSON.parse(localStorage.getItem(k)).story.inventory.hero.keel, key)
    const door = async (town) => {
      await q('[data-district]').click()
      await q('[data-trade="' + town + '"]').click()
      await q('[data-leave-house]').waitFor()
    }
    const talk = async (town) => {
      await q('[data-talk="' + town + '"]').click()
    }
    const d = q('dialog[data-signal-scene="old-ferry"]')
    const close = async () => {
      await d.waitFor()
      for (let n = 0; n < 10 && (await d.count()); n++) await q('[data-signal-next]').click()
    }
    const leave = async () => {
      await q('[data-leave-house]').click()
      await q('[data-leave-house]').waitFor({ state: 'detached' })
    }

    const quick = async (city) => {
      await q('.world-mini').click()
      await q('.world-sheet select').selectOption(city)
      await q('[data-jump]').click()
      await q('[data-district="' + city + '"]').waitFor()
      for (let n = 0; n < 45 && (await q('[data-signal-next]').count()); n++)
        await q('[data-signal-next]').click()
    }
    await door('fisher')
    await talk('fisher')
    await d.waitFor()
    assert.ok(await d.locator('[data-signal-portrait] svg').count())
    await close()
    assert.equal(await read(), 'heard-fisher')
    await leave()
    await door('boatshop')
    await talk('boatshop')
    await close()
    assert.equal(await read(), 'both')
    await talk('boatshop')
    await q('.cart-choice strong').waitFor()
    await page.keyboard.press('Escape')
    await q('.cart-choice').waitFor({ state: 'detached' })
    assert.equal(await read(), 'both')
    await page.reload()
    if (ferry) {
      await leave()
      await door('fisher')
    }
    await talk(ferry ? 'fisher' : 'boatshop')
    await q('.cart-choice .field-accept').press('Enter')
    // The choice is durable even when the player leaves during the response.
    await d.waitFor()
    if (lang === 'ja') await page.reload()
    else await close()
    assert.equal(await read(), ferry ? 'ferry' : 'school')
    await talk(ferry ? 'fisher' : 'boatshop')
    await close()
    assert.equal(await read(), ferry ? 'ferry' : 'school')
    await leave()
    if (ferry) await quick('camp')
    const finalDesk = ferry ? 'post' : 'loft'
    await door(finalDesk)
    await talk(finalDesk)
    await close()
    assert.equal(await read(), ferry ? 'delivered' : 'stitched')
    await leave()
    if (ferry) await quick('reed-camp')
    await door('cottage')
    await q('[data-house="cottage"]').click()
    const select = q('dialog.household select').nth(2)
    const toy = ferry ? 'first-bell' : 'seven-sails'
    assert.equal(await select.locator('option').count(), 6)
    await select.selectOption(toy)
    await q('dialog.household').waitFor({ state: 'detached' })
    await page.reload()
    await q('[data-house="cottage"]').click()
    assert.equal(await select.inputValue(), toy)
    await page.keyboard.press('Escape')
    await page.waitForTimeout(300)
    assert.deepEqual(errors, [])
    console.log('Old ferry', lang, toy, 'OK')
    await page.close()
  }
} finally {
  await browser.close()
}
