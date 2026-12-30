import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readyRescue, solveRescue } from '../../.native/tests/tests/rail-helpers.js'
import { FakeRuntime, MemoryStorage } from '../../.native/tests/tests/helpers.js'
import { VariantRepository } from '../../.native/tests/src/persistence/variant-repository.js'
import { ExpeditionSession } from '../../.native/tests/src/application/expedition-session.js'

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE)
const base = process.env.GAME_URL ?? 'http://127.0.0.1:4824/minefarer/'
const key = (base.endsWith('/dev/') ? 'minefarer.dev:' : '') + 'minefarer.adventure.v1'
const storage = new MemoryStorage()
const repo = new VariantRepository(storage)
readyRescue(repo)
const session = new ExpeditionSession(repo.forCampaign('quarry-rescue'), new FakeRuntime())
assert.ok(session.start('explorer', []))
for (const action of solveRescue()) {
  assert.ok(session.dispatch(action))
  if (session.run.floor === 3) break
}
for (const scene of ['rail-entry', 'rail-brakes', 'rail-rescue'])
  session.completeCampaignScene(scene)

const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  for (const language of ['en', 'ja', 'zh']) {
    const page = await browser.newPage({ hasTouch: true, reducedMotion: 'reduce' })
    page.setDefaultTimeout(8500)
    await page.goto(base)
    await page.evaluate(({ key, value }) => localStorage.setItem(key, value), {
      key,
      value: storage.getItem('minesweeper.variants.v1.expedition'),
    })
    await page.goto(base + '?page=campaign&stage=quarry-rescue&lang=' + language)
    await page.locator('.action-dock .rail-controls').waitFor()
    for (const [width, height] of [
      [320, 780],
      [521, 320],
      [640, 360],
      [1440, 900],
    ]) {
      await page.setViewportSize({ width, height })
      const controls = await page.locator('.action-dock .rail-controls button').evaluateAll(
        (buttons) =>
          buttons.filter((button) => {
            const r = button.getBoundingClientRect()
            return (
              r.height >= 30 &&
              r.width >= 30 &&
              r.x >= 0 &&
              r.y >= 0 &&
              r.right <= innerWidth + 1 &&
              r.bottom <= innerHeight + 1 &&
              button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
            )
          }).length,
      )
      assert.equal(controls, 5, language + ' @ ' + width)
      await page.locator('.rail-controls [data-control="help"]').tap()
      await page.locator('dialog[open] .rail-guide').waitFor()
      await page.keyboard.press('Escape')
    }
    await page.close()
  }
  console.log('Two rail turnouts, winches and the guide are reachable in all three languages')
} finally {
  await browser.close()
}
