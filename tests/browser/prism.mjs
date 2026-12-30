import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

import { VariantRepository } from '../../.native/tests/src/persistence/variant-repository.js'
import { ExpeditionSession } from '../../.native/tests/src/application/expedition-session.js'
import { CampSession } from '../../.native/tests/src/application/camp-session.js'
import { createStoryRun } from '../../.native/tests/src/game/story.js'
import { checkpointStory } from '../../.native/tests/src/game/story-checkpoint.js'
import { campaignProgress, updateCampaign } from '../../.native/tests/src/game/campaign-catalog.js'
import { solveObservatory } from '../../.native/tests/tests/observatory-helpers.js'
import { MemoryStorage, FakeRuntime } from '../../.native/tests/tests/helpers.js'

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE)
const base = process.env.GAME_URL ?? 'http://127.0.0.1:4824/minefarer/'
const key = 'minesweeper.variants.v1.expedition'
const storage = new MemoryStorage(),
  repo = new VariantRepository(storage)
new ExpeditionSession(repo, new FakeRuntime()).start('explorer', [])
const camp = new CampSession(repo),
  world = createStoryRun(3)
camp.saveStory({
  ...camp.story,
  hero: {
    combatXP: 500,
    worn: ['paring'],
    forged: ['paring'],
    pastimes: {
      cuisine: 6,
      tools: ['pot'],
      recipes: ['soup'],
      cooked: ['soup'],
      stock: { soup: 3 },
    },
  },
  arrived: true,
  mapOwned: true,
  campPosition: 31,
  completed: ['reach-camp', 'meet-guide', 'survey-road', 'repair-lift', 'reach-tower'],
  facts: [
    'camp-reached',
    'guide-met',
    'lift-discovered',
    'spindle-secured',
    'lift-restored',
    'tower-reached',
  ],
  dialogue: {
    completed: [
      'wake',
      'flag',
      'open',
      'travel',
      'trail',
      'approach',
      'arrival',
      'guide',
      'north-road-start',
      'north-road-found',
      'quarry-lead',
      'spindle-found',
      'lift-repaired',
      'tower-arrival',
    ],
    active: null,
  },
  world: checkpointStory({ ...world, player: 86 }),
})
const saved = repo.expedition()
let campaign = saved.campaign
for (const id of ['tower-galleries', 'tower-relay'])
  campaign = updateCampaign(campaign, {
    ...campaignProgress(campaign, id),
    cleared: true,
    scenes: id === 'tower-relay' ? ['rescued'] : [],
  })
repo.saveExpedition({ ...saved, campaign })

camp.acceptRidgeRoute()
const s = new ExpeditionSession(repo.forCampaign('ridge-observatory'), new FakeRuntime())
assert.ok(s.start('explorer', []))
s.completeCampaignScene('ridge-entry')
for (const a of solveObservatory().actions) {
  if (a.index === s.run.exit && (a.type === 'move' || a.type === 'reveal')) break
  assert.ok(s.dispatch(a))
}
s.completeCampaignScene('ridge-reading')
const slot = (base.endsWith('/dev/') ? 'minefarer.dev:' : '') + 'minefarer.adventure.v1'
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  page.setDefaultTimeout(7500)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(base)
  await page.evaluate(({ k, v }) => localStorage.setItem(k, v), {
    k: slot,
    v: storage.getItem(key),
  })
  await page.goto(base + '?page=campaign&stage=ridge-observatory&lang=zh')
  const guide = page.locator('.sun-guide')
  await page.locator('.dungeon-field .field-surface canvas').first().waitFor()
  for (const [width, height] of [
    [640, 360],
    [810, 600],
    [320, 780],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height })
    await page.waitForSelector('.room-details', { state: 'attached' })
    const layout = await page.locator('.dungeon-field').boundingBox()
    const dock = await page.locator('.action-dock').boundingBox()
    assert.ok(
      layout.y >= 0 && layout.height >= height * 0.68 && layout.y + layout.height <= dock.y + 1,
    )
    if (width === 640) {
      await page.locator('.room-details').click()
      await page.locator('#room-panel').waitFor()
      await page.locator('.room-close').click()
      await page.locator('.trail-meal').click()
      await page.locator('[data-dish=soup]').click()
      await page.reload()
      await page.waitForSelector('.room-details')
      assert.ok(await page.locator('.trail-meal').isDisabled())
      assert.equal(
        await page.evaluate(
          (k) => JSON.parse(localStorage.getItem(k)).story.inventory.hero.pastimes.stock.soup,
          slot,
        ),
        2,
      )
    }
    const bar = await page.locator('.dungeon-field .field-tools').boundingBox()
    const box = await guide.boundingBox()
    assert.ok(box.y >= bar.y + bar.height || box.x + box.width <= bar.x)
  }
  const mirror = page.locator('[data-side="a"] [data-cell="84"]')
  assert.match(await mirror.getAttribute('aria-label'), /转动镜面/)
  assert.equal(await page.locator('[data-state="hidden"] .sun-object').count(), 0)
  await guide.click()
  await page.locator('.sun-sheet').waitFor()
  await page.keyboard.press('Escape')
  const press = async (i) => {
    const journal = () =>
      page.evaluate(
        (k) =>
          JSON.parse(localStorage.getItem(k)).campaign.stages.find(
            (s) => s.id === 'ridge-observatory',
          ).journal.actions,
        slot,
      )
    const old = await journal()
    await page.locator('[data-side="a"] [data-cell="' + i + '"]').press('Enter')
    await page.waitForFunction(
      ({ slot, l }) =>
        JSON.parse(localStorage.getItem(slot)).campaign.stages.find(
          (s) => s.id === 'ridge-observatory',
        ).journal.actions.length > l,
      { slot, l: old.length },
    )
    assert.deepEqual((await journal()).at(-1), { type: 'interact', index: i })
  }
  await press(84)
  await page.reload()
  await guide.waitFor()
  await press(62)
  await press(64)
  await page.getByText('琥珀已点亮').waitFor()
  await page.reload()
  await page.getByText('琥珀已点亮').waitFor()
  assert.deepEqual(errors, [])
  console.log('Ridge mirrors, help, mid-puzzle load and solved reload passed')
} finally {
  await browser.close()
}
