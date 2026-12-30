import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { battleFixture } from './battle-fixtures.mjs'
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright')
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
const base = process.env.GAME_URL ?? 'http://127.0.0.1:5173/minefarer/'
const key = (base.endsWith('/dev/') ? 'minefarer.dev:' : '') + 'minefarer.adventure.v1'
try {
  for (const [seed, seconds] of [
    [60, 30],
    [55, 45],
    [48, 0],
  ]) {
    const page = await browser.newPage({ reducedMotion: 'reduce' })
    const errors = []
    page.on('pageerror', (err) => errors.push(err.message))
    await page.clock.install({ time: new Date() })
    const fixture = battleFixture(seed).entered
    await page.goto(base)
    await page.evaluate(({ key, save }) => localStorage.setItem(key, JSON.stringify(save)), {
      key,
      save: fixture.save,
    })
    if (!seconds) {
      await page.evaluate(
        (k) => localStorage.setItem(k, JSON.stringify({ music: 0 })),
        key.replace('adventure', 'field.settings'),
      )
    }
    await page.addInitScript(() => {
      window.loopStarts = []
      const original = AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (this.loop) window.loopStarts.push([args[0], this.loopEnd - this.loopStart])
        return original.apply(this, args)
      }
    })
    await page.goto(base + '?ruleset=expedition&lang=zh')
    await page.locator('[data-guardian] canvas').first().waitFor()
    for (const sel of ['[data-scene=skip]', '[data-battle-skip]']) {
      if (await page.locator(sel).isVisible()) await page.locator(sel).click()
    }
    await page.locator('.variant-heading').dispatchEvent('pointerdown')
    const meter = page.locator('.guardian-window')
    const actions = () =>
      page.evaluate((k) => JSON.parse(localStorage.getItem(k)).journal.actions, key)
    const before = await actions()
    if (seconds) {
      await meter.waitFor()
      await page.locator('.variant-heading [data-control="pause"]').click()
      await page.waitForFunction(() => window.loopStarts.length >= 2)
      const loops = await page.evaluate(() => window.loopStarts)
      assert.deepEqual(loops, [
        [loops[0][0], 48],
        [loops[0][0], 12],
      ])
      await page.clock.fastForward(60000)
      assert.deepEqual(await actions(), before)
      await page.locator('.variant-pause [data-control="pause"]').click()
      await meter.waitFor()
      const remaining = Number(await meter.getAttribute('data-seconds'))
      assert.ok(remaining > seconds - 3 && remaining <= seconds)
      await page.clock.runFor((seconds + 1) * 1000)
      assert.deepEqual(await actions(), [...before, { type: 'end-turn' }])
    } else {
      await meter.waitFor()
      const span = Number(await meter.getAttribute('data-seconds'))
      assert.ok(span > 0 && span <= 45)
      assert.deepEqual(await page.evaluate(() => window.loopStarts), [])
      assert.deepEqual(
        await page.evaluate(() =>
          performance
            .getEntriesByType('resource')
            .filter((r) => /\.mp3($|\?)/.test(r.name))
            .map((r) => r.name),
        ),
        [],
      )
      await page.clock.runFor((span + 1) * 1000)
      assert.deepEqual(await actions(), [...before, { type: 'end-turn' }])
    }
    assert.deepEqual(errors, [])
    console.log(fixture.run.encounter.kind, seconds || 'muted', 'OK')
    await page.close()
  }
} finally {
  await browser.close()
}
