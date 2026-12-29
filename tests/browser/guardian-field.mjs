import { readyWreck } from '../../.native/tests/tests/wreck-helpers.js'
import { exploreOldFerry } from '../../.native/tests/tests/old-ferry-helpers.js'
import { solveConvoy } from '../../.native/tests/tests/convoy-helpers.js'
import { solveKeelcrab } from '../../.native/tests/tests/keelcrab-helpers.js'
import { MemoryStorage, FakeRuntime } from '../../.native/tests/tests/helpers.js'
import { VariantRepository } from '../../.native/tests/src/persistence/variant-repository.js'
import { ExpeditionSession } from '../../.native/tests/src/application/expedition-session.js'
import { StorySession } from '../../.native/tests/src/application/story-session.js'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
import { battleFixture } from './battle-fixtures.mjs'
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright')
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
const base = process.env.GAME_URL ?? 'http://127.0.0.1:5173/minefarer/'
const errors = []
const page = await browser.newPage({
  reducedMotion: 'reduce',
  viewport: { width: 1360, height: 900 },
})
page.setDefaultTimeout(8000)
page.on('pageerror', (e) => errors.push(e.message))
await page.exposeFunction('recordLayoutError', (message) => errors.push(message))
await page.addInitScript(() => {
  window.addEventListener('error', (e) => {
    if (e.message?.includes('ResizeObserver')) window.recordLayoutError(e.message)
  })
})
const key = (base.endsWith('/dev/') ? 'minefarer.dev:' : '') + 'minefarer.adventure.v1'
async function open(entry, kind, language) {
  await page.goto(base)
  await page.evaluate(({ key, s }) => localStorage.setItem(key, JSON.stringify(s)), {
    key,
    s: entry.save,
  })
  await page.goto(base + '?ruleset=expedition&lang=' + language)
  await page
    .locator('[data-guardian="' + kind + '"] .field-surface canvas')
    .first()
    .waitFor()
  for (const selector of ['[data-scene="skip"]', '[data-battle-skip]']) {
    const b = page.locator(selector)
    if (await b.isVisible()) await b.click()
  }
  assert.equal(await page.locator('dialog[open]').count(), 0, kind)
}
async function click(command) {
  await page
    .locator('[data-control="' + command + '"]')
    .first()
    .click()
}
try {
  const types = new Set()
  for (const seed of [48, 49, 50, 51, 53, 54, 55, 60]) {
    const fixture = battleFixture(seed)
    const kind = fixture.entered.run.encounter.kind
    types.add(kind)
    if (kind === 'matrix') await page.setViewportSize({ width: 390, height: 844 })
    await open(fixture.entered, kind, ['zh', 'ja', 'en'][seed % 3])
    if (kind === 'matrix') {
      // Check the actual labels canvas, since the accessible fallback grid is still in the DOM.
      const overlay = page.locator('.field-surface canvas').last()
      await overlay.evaluate((canvas) => {
        const ctx = canvas.getContext('2d')
        const clear = ctx.clearRect.bind(ctx)
        const paint = ctx.fillText.bind(ctx)
        canvas.labels = []
        ctx.clearRect = (...args) => {
          canvas.labels = []
          clear(...args)
        }
        ctx.fillText = (text, x, y, ...args) => {
          canvas.labels.push({ text, x, y })
          paint(text, x, y, ...args)
        }
      })
      await click('observe')
      assert.equal(await page.locator('.matrix-edge-clue').count(), 6)
      const { rows, columns } = fixture.entered.run.encounter.regions[0]
      const clues = [...rows, ...columns].map((runs) => runs.join(' ') || '0')
      await page.waitForFunction((clues) => {
        const canvas = document.querySelector('.field-surface canvas + canvas')
        const labels = canvas.labels.slice(-6)
        return clues.every((s, i) => {
          const p = labels[i]
          return (
            p?.text === s &&
            p.x > 8 &&
            p.x < canvas.clientWidth - 8 &&
            p.y > 9 &&
            p.y < canvas.clientHeight - 9
          )
        })
      }, clues)
      await page.locator('.matrix-region-cell').first().press('f')
      await page.waitForFunction(() =>
        document
          .querySelector('.field-surface canvas + canvas')
          .labels.some((item) => item.text === '◇'),
      )
      await page.keyboard.press('Escape')
      assert.equal(await page.locator('.matrix-observation:not([hidden])').count(), 0)
      await page.waitForFunction(() =>
        document
          .querySelector('.field-surface canvas + canvas')
          .labels.every((item) => item.text !== '◇'),
      )
      await page.setViewportSize({ width: 1360, height: 900 })
    }
    if (kind === 'mirror') {
      await click('shift')
      await page.locator('.mirror-active[data-realm="dusk"]').waitFor()
    }
    await click('end-turn')
    await page.waitForFunction(
      (key) => JSON.parse(localStorage.getItem(key)).journal.actions.at(-1)?.type === 'end-turn',
      key,
    )
    await open(fixture.last, kind, 'zh')
    assert.ok(['attack', 'end-turn'].includes(fixture.last.action.type))
    await click(fixture.last.action.type)
    await page
      .locator('dialog[open] [data-control="descend"],dialog[open] [data-control^="relic:"]')
      .first()
      .waitFor()
    assert.deepEqual(errors, [])
    console.log('Loaded, acted and won', kind)
  }
  assert.equal(types.size, 8)
  const storage = new MemoryStorage(),
    repo = new VariantRepository(storage),
    camp = readyWreck(repo)
  camp.acceptWreckRumor()
  const world = new StorySession(camp)
  for (const a of exploreOldFerry(world.run, 76).actions) assert.ok(world.dispatch(a))
  assert.ok(world.travelNorthwest())
  for (const a of exploreOldFerry(world.run, 118).actions) assert.ok(world.dispatch(a))
  const stage = new ExpeditionSession(repo.forCampaign('wreck-harbor'), new FakeRuntime())
  assert.ok(stage.start('explorer', []))
  for (let floor = 1; floor <= 4; floor++) {
    for (const a of solveConvoy(stage.run)) assert.ok(stage.dispatch(a))
    assert.ok(stage.dispatch({ type: 'descend' }))
  }
  const orders = solveKeelcrab(stage.run)
  assert.ok(orders)
  for (const a of orders.slice(0, -1)) assert.ok(stage.dispatch(a))
  const last = orders.at(-1)
  assert.equal(last.type, 'sail')
  const data = storage.getItem('minesweeper.variants.v1.expedition')
  await page.goto(base)
  await page.evaluate(({ key, data }) => localStorage.setItem(key, data), { key, data })
  await page.goto(base + '?page=campaign&stage=wreck-harbor&lang=zh')
  await page.locator('[data-guardian="keelcrab"] .field-surface').waitFor()
  async function advance() {
    for (let i = 0; i < 30 && (await page.locator('dialog[open] [data-signal-next]').count()); i++)
      await page.locator('dialog[open] [data-signal-next]').click()
  }
  await advance()
  await click('river-plan:' + last.index)
  await click('sail')
  await advance()
  await page.locator('dialog[open] [data-control="camp"]').first().waitFor()
  assert.match(await page.locator('dialog[open]').innerText(), /引航铃/)
  assert.deepEqual(errors, [])
  console.log('Final counter and quest reward passed for keelcrab')
} finally {
  await browser.close()
}
