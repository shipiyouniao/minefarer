import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readyChapterTwo } from '../../.native/tests/tests/recollection-helpers.js'
import { MemoryStorage } from '../../.native/tests/tests/helpers.js'
import { StorySession } from '../../.native/tests/src/application/story-session.js'
import { VariantRepository } from '../../.native/tests/src/persistence/variant-repository.js'
import { AdventureStorage } from '../../.native/tests/src/platform/adventure-storage.js'
import { Countryside, inDistrict } from '../../.native/tests/src/game/countryside.js'
import { Trail } from '../../.native/tests/src/game/trail.js'
import { recordStoryFacts } from '../../.native/tests/src/game/story-quests.js'
import { campaignProgress, updateCampaign } from '../../.native/tests/src/game/campaign-catalog.js'

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.GAME_URL || 'http://127.0.0.1:4173/minefarer/'
const key = 'minefarer.adventure.v1'
const slot = base.endsWith('/dev/') ? 'minefarer.dev:' + key : key
const storage = new MemoryStorage()
const repo = new VariantRepository(new AdventureStorage(storage))
const camp = readyChapterTwo(repo)
const story = new StorySession(camp)
camp.saveStory(recordStoryFacts(camp.story, ['toma-rescued']))
const before = repo.expedition()
repo.saveExpedition({
  ...before,
  campaign: updateCampaign(before.campaign, {
    ...campaignProgress(before.campaign, 'quarry-rescue'),
    cleared: true,
    scenes: ['rail-entry', 'rail-brakes', 'rail-rescue', 'rail-home'],
  }),
})

const land = new Countryside()
const road = land.passages.find((r) => r.from === 'blockade-pass' && r.to === 'reed-camp')
const border = road.path.findIndex((i) => !land.cells[i]?.place && inDistrict(i, road.to))
const at = road.path[border - 1]
const step = road.path[border]
story.saveTrail({ ...new Trail(land).checkpoint(), position: at })
const crossing = storage.getItem(key)
assert.ok(story.fastTravelCamp('camp'))

const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
try {
  const arrival = await browser.newPage({
    viewport: { width: 900, height: 650 },
    reducedMotion: 'reduce',
  })
  arrival.setDefaultTimeout(8000)
  await arrival.addInitScript(
    ({ slot, crossing }) => {
      if (!localStorage.getItem(slot)) localStorage.setItem(slot, crossing)
    },
    { slot, crossing },
  )
  await arrival.goto(base + '?page=story&lang=zh')
  const cross = () => arrival.locator('[data-footstep="' + step + '"]').press('Enter')
  await cross()
  await arrival.locator('.cart-choice strong').waitFor()
  await arrival.keyboard.press('Escape')
  await arrival.locator('.cart-choice').waitFor({ state: 'detached' })
  await arrival.reload()
  await arrival.locator('.field-steps[data-position="' + at + '"]').waitFor({ state: 'attached' })
  await cross()
  await arrival.locator('.cart-choice .field-accept').click()
  await arrival.locator('[data-story-scene="reed-camp"]').waitFor({ state: 'attached' })
  await arrival.reload()
  assert.equal(
    await arrival.evaluate(
      (slot) => JSON.parse(localStorage.getItem(slot)).story.inventory.hero.letter,
      slot,
    ),
    'slept',
  )
  await arrival.close()

  for (const [width, height, language, trade] of [
    [1280, 850, 'zh', 'post'],
    [390, 844, 'en', 'kitchen'],
    [700, 570, 'ja', 'post'],
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.setDefaultTimeout(9000)
    const q = (selector) => page.locator(selector)
    const read = () =>
      page.evaluate(
        (slot) => JSON.parse(localStorage.getItem(slot)).story.inventory.hero.letter,
        slot,
      )
    const talk = () => q('[data-story-cell="29"]').press('Enter')
    const choose = async () => {
      await q('.cart-choice .field-accept').click()
      await q('.trail-note:not(.cart-choice) .field-accept').click()
    }
    await page.addInitScript(
      ({ slot, value }) => {
        if (!localStorage.getItem(slot)) localStorage.setItem(slot, value)
      },
      { slot, value: storage.getItem(key) },
    )
    await page.goto(base + '?page=story&lang=' + language)
    await q('.field-surface canvas').first().waitFor()
    await talk()
    await q('[data-signal-scene="rail-camp"][open]').waitFor()
    for (let i = 0; i < 3; i++) await q('[data-signal-next]').click()
    await q('.cart-choice').waitFor()
    await page.keyboard.press('Escape')
    assert.equal(await read(), undefined)
    await talk()
    await choose()
    assert.equal(await read(), 'letter')
    await page.reload()
    await q('.field-surface canvas').first().waitFor()
    await talk()
    await choose()
    assert.equal(await read(), 'returned')
    await talk()
    await choose()
    await q('[data-district]').click()
    await q('[data-trade="' + trade + '"]').click()
    const keeper = q('[data-talk="' + trade + '"]')
    await keeper.click()
    await q('.cart-choice strong').waitFor()
    assert.ok(await q('.cart-choice').evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
    await page.keyboard.press('Escape')
    assert.equal(await read(), 'letter')
    await keeper.click()
    await choose()
    const sent = trade === 'post'
    assert.equal(await read(), sent ? 'mail' : 'supper')
    await page.reload()
    await q('.field-surface canvas').first().waitFor()
    assert.equal(
      await q('[data-story-cell="29"][data-field-icon="resident"]').count(),
      sent ? 0 : 1,
    )
    assert.equal(await read(), sent ? 'mail' : 'supper')
    assert.deepEqual(errors, [])
    await page.close()
  }
  console.log(
    'Toma, cancellation, return, both delivery counters and reload passed in all languages.',
  )
} finally {
  await browser.close()
}
