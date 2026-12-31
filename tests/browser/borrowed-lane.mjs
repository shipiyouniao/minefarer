import assert from 'node:assert/strict'
import { FakeRuntime, MemoryStorage } from '../../.native/tests/tests/helpers.js'
import { readyWreck } from '../../.native/tests/tests/wreck-helpers.js'
import { solveLane } from '../../.native/tests/tests/lane-helpers.js'
import { solveCauseway } from '../../.native/tests/tests/causeway-helpers.js'
import { ExpeditionSession } from '../../.native/tests/src/application/expedition-session.js'
import { StorySession } from '../../.native/tests/src/application/story-session.js'
import { VariantRepository } from '../../.native/tests/src/persistence/variant-repository.js'
import { pendingCausewayScene } from '../../.native/tests/src/game/causeway-story.js'
import { createRequire } from 'node:module'
const disk = new MemoryStorage(),
  repo = new VariantRepository(disk)
const camp = readyWreck(repo)
let story = new StorySession(camp)
assert.ok(story.travelNorthwest())
assert.ok(story.dispatch({ type: 'visit', index: 45 }))
const prior = new ExpeditionSession(repo.forCampaign('broken-causeway'), new FakeRuntime())
assert.ok(prior.start('explorer', []))
for (let floor = 1; floor <= 3; floor++) {
  prior.completeCampaignScene(pendingCausewayScene(prior.run, prior.stageProgress))
  for (const a of solveCauseway(prior.run).actions) assert.ok(prior.dispatch(a))
  if (prior.run.phase === 'reward') {
    const relic = prior.run.offers[0]
    prior.dispatch(relic ? { type: 'relic', relic } : { type: 'descend' })
  }
}
prior.completeCampaignScene('causeway-end')
prior.returnToCamp()
story = new StorySession(camp)
assert.ok(story.travelNorthwest())
assert.ok(story.dispatch({ type: 'visit', index: 24 }))
const stage = new ExpeditionSession(repo.forCampaign('borrowed-lane'), new FakeRuntime())
const save = () => disk.getItem('minesweeper.variants.v1.expedition')
const out = { before: save() }
const coins = camp.camp.supplies
assert.ok(stage.start('explorer', []))
const steps = solveLane(stage.run)
stage.completeCampaignScene('lane-entry')
for (let j = 0; j < steps.length; j++) {
  const a = steps[j]
  const prior = save()
  assert.ok(stage.dispatch(a))
  const pending = pendingCausewayScene(stage.run, stage.stageProgress)
  if (pending) {
    out['prior-' + pending] = prior
    stage.completeCampaignScene(pending)
  }
}
assert.equal(camp.camp.supplies, coins + 260)
assert.ok(camp.story.completed.includes('free-skiffs'))
stage.completeCampaignScene('lane-end')
assert.equal(camp.camp.supplies, coins + 260)

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE)
const base = process.env.GAME_URL || 'http://127.0.0.1:4175/minefarer/'
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'msedge',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({
    viewport: { width: 1360, height: 890 },
    reducedMotion: 'reduce',
    hasTouch: true,
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const open = async (name, lang = 'zh') => {
    await page.goto(base, { waitUntil: 'domcontentloaded' })
    await page.evaluate((value) => localStorage.setItem('minefarer.adventure.v1', value), out[name])
    await page.goto(
      base +
        '?page=' +
        (name === 'before' ? 'story' : 'campaign&stage=borrowed-lane') +
        '&lang=' +
        lang,
    )
    await page.locator('.field-surface canvas').first().waitFor()
  }
  const bar = (scene) => page.locator('dialog[open][data-signal-scene="' + scene + '"]')
  const finish = async (scene) => {
    const dialog = bar(scene)
    await dialog.waitFor()
    for (let j = 0; j < 24 && (await dialog.count()); j++)
      await dialog.locator('[data-signal-next]').click()
    assert.equal(await dialog.count(), 0)
  }
  await open('before')
  await page.locator('[data-story-campaign][href*="borrowed-lane"]').click()
  await page.locator('.in-dungeon:not(.stage-loading) .room-band').waitFor({ state: 'attached' })
  await finish('lane-entry')
  const band = page.locator('.room-band')
  await band.waitFor({ state: 'attached' })
  assert.match(await band.textContent(), /0\/2/)
  const cell = (i) => page.locator('[data-side="a"] [data-cell="' + i + '"]')
  // Updating the HUD must preserve the canvas aspect when the player moves.
  const canvas = page.locator('.field-surface canvas').first()
  const size = () => canvas.evaluate((el) => [el.width, el.height, el.clientWidth, el.clientHeight])
  const before = await size()
  assert.equal(
    await page.locator('[data-field-action="follow"]').getAttribute('aria-pressed'),
    'false',
  )
  await cell(944).press('Enter')
  await page
    .locator('.variant-metrics')
    .filter({ hasText: /操作数\s*1/ })
    .waitFor({ state: 'attached' })
  await page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  )
  assert.deepEqual(await size(), before)
  await open('prior-lane-first', 'en')
  await cell(432).press('Enter')
  await bar('lane-first').waitFor()
  assert.match(await band.textContent(), /1\/2/)
  await page.setViewportSize({ width: 320, height: 800 })
  await open('prior-lane-clear', 'ja')
  await cell(1002).press('Enter')
  await finish('lane-clear')
  assert.match(await band.textContent(), /2\/2/)
  await open('prior-lane-lend')
  const plank = page.locator('[data-control="bridge-pick:1"]')
  await plank.tap()
  await finish('lane-lend')
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await cell(344).press('Enter')
  const bridge = page.locator('.causeway-bridge')
  await bridge.first().waitFor({ state: 'attached' })
  assert.equal(await bridge.count(), 4)
  await page.reload()
  await bridge.first().waitFor({ state: 'attached' })
  assert.equal(await bridge.count(), 4)
  assert.equal(await bar('lane-lend').count(), 0)
  await page.setViewportSize({ width: 1360, height: 890 })
  await open('prior-lane-end')
  await cell(153).press('Enter')
  await bar('lane-end').waitFor()
  await page.waitForFunction(
    () => document.querySelector('.dungeon-field').getBoundingClientRect().width >= innerWidth - 1,
  )
  await finish('lane-end')
  await page.locator('dialog[open] .settlement-total').waitFor()
  assert.deepEqual(errors, [])
  console.log(
    'Borrowed Tide Alley: campaign entry, both moorings, mobile plank, journal and mill settlement OK',
  )
} finally {
  await browser.close()
}
