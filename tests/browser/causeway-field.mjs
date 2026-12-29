import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { ExpeditionSession } from '../../.native/tests/src/application/expedition-session.js'
import { StorySession } from '../../.native/tests/src/application/story-session.js'
import { causewaySpans } from '../../.native/tests/src/game/causeway.js'
import { VariantRepository } from '../../.native/tests/src/persistence/variant-repository.js'
import { solveCauseway } from '../../.native/tests/tests/causeway-helpers.js'
import { FakeRuntime, MemoryStorage } from '../../.native/tests/tests/helpers.js'
import { readyWreck } from '../../.native/tests/tests/wreck-helpers.js'

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE)
const base = process.env.GAME_URL || 'http://127.0.0.1:4175/minefarer/'
const storage = new MemoryStorage()
const repo = new VariantRepository(storage)
const world = new StorySession(readyWreck(repo))
assert.ok(world.travelNorthwest())
assert.ok(world.dispatch({ type: 'visit', index: 45 }))
const stage = new ExpeditionSession(repo.forCampaign('broken-causeway'), new FakeRuntime())
assert.ok(stage.start('explorer', []))
stage.completeCampaignScene('causeway-entry')
const [span] = causewaySpans(stage.run)
const key = 'minesweeper.variants.v1.expedition'
const first = storage.getItem(key)
for (const action of solveCauseway(stage.run).actions) assert.ok(stage.dispatch(action))
const relic = stage.run.offers[0]
assert.ok(stage.dispatch(relic ? { type: 'relic', relic } : { type: 'descend' }))
stage.completeCampaignScene('causeway-lengths')
const second = storage.getItem(key)

const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'msedge',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  for (const mode of ['keyboard', 'swap', 'fallback']) {
    const page = await browser.newPage({
      viewport: { width: mode === 'swap' ? 1440 : 390, height: 900 },
      reducedMotion: 'reduce',
      hasTouch: true,
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    // Chrome reports undelivered ResizeObserver notifications as window errors.
    await page.exposeFunction('recordLayoutError', (message) => errors.push(message))
    await page.addInitScript(
      ({ save, fallback }) => {
        window.addEventListener('error', (e) => {
          if (e.message?.includes('ResizeObserver')) window.recordLayoutError(e.message)
        })
        if (fallback) window.WebGL2RenderingContext = undefined
        localStorage.setItem('minefarer.adventure.v1', save)
      },
      { save: mode === 'swap' ? second : first, fallback: mode === 'fallback' },
    )
    await page.goto(base + '?page=campaign&stage=broken-causeway&lang=en')
    await page
      .locator(mode === 'fallback' ? '.field-tools small' : '.dungeon-field .field-surface')
      .waitFor()
    await page.locator('.causeway-lesson button').tap()
    if (mode === 'swap') {
      await page.locator('[data-control="bridge-pick:1"]').tap()
      await page.locator('.causeway-hint').filter({ hasText: 'No crossing fits' }).waitFor()
    } else {
      const fallback = mode === 'fallback'
      const plan = page.locator('[data-control="bridge-plan"]')
      assert.equal(await plan.isVisible(), fallback)
      if (fallback) await plan.tap()
      await page.locator(`[data-side="a"] [data-cell="${span.to}"]`).press('Enter')
      if (fallback) {
        assert.equal(await page.locator('.causeway-bridge').count(), 0)
        await page.locator('[data-control="bridge-build"]').tap()
      }
      const bridge = page.locator(`[data-cell="${span.water[0]}"].causeway-bridge`)
      await bridge.waitFor({ state: 'attached' })
      assert.equal(await page.locator('.causeway-bridge').count(), span.water.length)
      if (!fallback) {
        await bridge.press('Enter')
        const choice = page.locator('.field-choice')
        await choice.getByRole('button', { name: 'Walk there' }).waitFor()
        await page.keyboard.press('Escape')
        assert.equal(await bridge.evaluate((cell) => cell === document.activeElement), true)
        await page.keyboard.press('Enter')
        await choice.getByRole('button', { name: 'Recover plank' }).tap()
        await bridge.waitFor({ state: 'detached' })
        assert.equal(await page.locator('.causeway-bridge').count(), 0)
      }
    }
    assert.deepEqual(errors, [])
    await page.close()
    console.log(`Causeway ${mode} passed`)
  }
} finally {
  await browser.close()
}
