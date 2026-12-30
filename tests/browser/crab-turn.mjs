import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

import { readyWreck } from '../../.native/tests/tests/wreck-helpers.js'
import { solveConvoy } from '../../.native/tests/tests/convoy-helpers.js'

import { exploreOldFerry } from '../../.native/tests/tests/old-ferry-helpers.js'
import { MemoryStorage, FakeRuntime } from '../../.native/tests/tests/helpers.js'
import { VariantRepository } from '../../.native/tests/src/persistence/variant-repository.js'
import { StorySession } from '../../.native/tests/src/application/story-session.js'
import { ExpeditionSession } from '../../.native/tests/src/application/expedition-session.js'
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE)
const base = process.env.GAME_URL || 'http://127.0.0.1:4175/minefarer/'
const key = 'minesweeper.variants.v1.expedition'
const storage = new MemoryStorage(),
  repo = new VariantRepository(storage),
  camp = readyWreck(repo)
camp.acceptWreckRumor()
const story = new StorySession(camp)
for (const action of exploreOldFerry(story.run, 76).actions) assert.ok(story.dispatch(action))
assert.ok(story.travelNorthwest())
for (const action of exploreOldFerry(story.run, 118).actions) assert.ok(story.dispatch(action))
const expected = new ExpeditionSession(repo.forCampaign('wreck-harbor'), new FakeRuntime())
assert.ok(expected.start('explorer', []))

let convoy
for (let floor = 1; floor <= 4; floor++) {
  if (floor === 4) convoy = storage.getItem(key)
  for (const action of solveConvoy(expected.run)) assert.ok(expected.dispatch(action))
  assert.ok(expected.dispatch({ type: 'descend' }))
}
assert.equal(expected.run.encounter.kind, 'keelcrab')
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
const slot = (base.endsWith('/dev/') ? 'minefarer.dev:' : '') + 'minefarer.adventure.v1'
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  page.setDefaultTimeout(8500)
  await page.clock.install({ time: new Date() })
  await page.goto(base)
  await page.evaluate(({ k, v }) => localStorage.setItem(k, v), {
    k: slot,
    v: storage.getItem(key),
  })
  await page.goto(base + '?page=campaign&stage=wreck-harbor&lang=zh')
  await page.locator('[data-guardian=keelcrab] canvas').first().waitFor()
  for (const sel of ['[data-scene=skip]', '[data-battle-skip]']) {
    if (await page.locator(sel).isVisible()) await page.locator(sel).click()
  }
  for (let i = 0; i < 16; i++) {
    const b = page
      .locator('dialog.encounter-stage[open] button,dialog[open] [data-signal-next]')
      .first()
    if (!(await b.count())) break
    await b.click()
  }
  const meter = page.locator('.guardian-window')
  await meter.waitFor()
  const read = () =>
    page.evaluate(
      (k) =>
        JSON.parse(localStorage.getItem(k)).campaign.stages.find((s) => s.id === 'wreck-harbor')
          .journal.actions,
      slot,
    )
  const first = await read()
  for (const [width, height] of [
    [810, 600],
    [320, 780],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height })
    const bar = await page.locator('.dungeon-field .field-tools').boundingBox()
    const box = await meter.boundingBox()
    assert.ok(box.y >= bar.y + bar.height || box.x + box.width <= bar.x)
    if (width <= 990) {
      const hp = await page.locator('.field-tactical').boundingBox()
      const hint = await page.locator('.pressure-hint').boundingBox()
      assert.ok(hint.x + hint.width <= hp.x, 'The route hint must leave room for both health bars')
    }
  }
  await page.clock.runFor(46100)
  assert.deepEqual(await read(), [...first, { type: 'end-turn' }])
  assert.ok(Number(await meter.getAttribute('data-seconds')) > 40)
  await page.reload()
  if (await page.locator('dialog.encounter-stage[open] button').count())
    await page.locator('dialog.encounter-stage[open] button').click()
  await meter.waitFor()
  assert.deepEqual(await read(), [...first, { type: 'end-turn' }])
  console.log('45 second berth strike and saved turn passed')
  const trial = await browser.newPage({
    viewport: { width: 640, height: 360 },
    reducedMotion: 'reduce',
  })
  await trial.goto(base)
  await trial.evaluate(({ k, v }) => localStorage.setItem(k, v), { k: slot, v: convoy })
  await trial.goto(base + '?page=campaign&stage=wreck-harbor&lang=zh')
  await trial.locator('.dungeon-field').waitFor()
  for (let i = 0; i < 20; i++) {
    const line = trial.locator('dialog[open] [data-signal-next]')
    if (!(await line.count())) break
    await line.click()
  }
  if (await trial.locator('.convoy-lesson button').count())
    await trial.locator('.convoy-lesson button').click()
  for (const [width, height] of [
    [640, 360],
    [320, 780],
    [1440, 900],
  ]) {
    await trial.setViewportSize({ width, height })
    for (const n of [0, 2, 3, 1]) {
      await trial.locator('[data-control="convoy-pick:' + n + '"]').click()
      const key = String.fromCharCode(97 + n)
      await trial.locator('.chosen-boat [data-control="convoy-' + key + ':0"]').waitFor()
      const clip = await trial.locator('.convoy-controls button:visible').evaluateAll((buttons) =>
        buttons.some((el) => {
          const r = el.getBoundingClientRect()
          return r.x < 0 || r.y < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1
        }),
      )
      assert.equal(clip, false)
    }
  }
  console.log('Reassigning all four boats on touch and wide displays passed')
} finally {
  await browser.close()
}
