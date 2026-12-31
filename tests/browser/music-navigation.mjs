import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.GAME_URL || 'http://127.0.0.1:5173/minefarer/'
for (const policy of ['user-gesture-required', 'no-user-gesture-required']) {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'chrome',
    args: ['--enable-unsafe-swiftshader', '--autoplay-policy=' + policy],
  })
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce' })
    page.setDefaultTimeout(15000)
    await page.addInitScript(() => {
      window.loops = []
      const start = AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (this.loop) window.loops.push(this)
        return start.apply(this, args)
      }
    })
    let last = 0
    async function playing() {
      await page.waitForFunction((t) => window.loops[0]?.context.currentTime > t, last)
      const state = await page.evaluate(() =>
        window.loops.map((node) => [node.context.state, node.context.currentTime]),
      )
      assert.equal(state.length, 1)
      assert.equal(state[0][0], 'running')
      last = state[0][1]
    }
    await page.goto(base + '?lang=zh')
    await page.locator('.title-world.ready').waitFor()
    if (policy === 'no-user-gesture-required') await playing()
    // A link can be the first gesture. There must be no second click on the destination.
    await page.locator('.destination-free').click()
    await page.locator('.title-world.ready').waitFor()
    await playing()
    await page.locator('.route-back').click()
    await page.locator('.title-world.ready').waitFor()
    await playing()
    await page.goBack()
    await page.locator('[data-menu=free]').waitFor()
    await playing()
    for (const mode of ['classic', 'sonar', 'twin', 'survey']) {
      await page.locator('.free-mode-card[href*="ruleset=' + mode + '"]').press('Enter')
      await page.locator('.board .cell').first().waitFor({ state: 'attached' })
      await playing()
      await page.locator('.route-back').click()
      await page.locator('.title-world.ready').waitFor()
      await playing()
    }
    await page.goBack()
    await page.goForward()
    await page.locator('.title-world.ready').waitFor()
    await playing()
    console.log(policy, 'one uninterrupted music source across all free games')
  } finally {
    await browser.close()
  }
}
