import assert from 'node:assert/strict'
import { nextFrameTime } from '../../rendering/frame-time.mjs'
import { createRequire } from 'node:module'
for (const [fps, hz] of [
  [45, 60],
  [90, 120],
  [120, 144],
  [0, 60],
]) {
  let next = 0,
    paints = 0
  for (let tick = 0; tick < hz * 10; tick++) {
    const deadline = nextFrameTime((tick * 1000) / hz, fps, next)
    if (deadline === null) continue
    paints++
    next = deadline
  }
  assert.equal(paints, (fps || hz) * 10)
}
assert.equal(nextFrameTime(15000, 30, 10), 15000 + 1000 / 30)

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.GAME_URL || 'http://127.0.0.1:5173/minefarer/'
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  // A storage restriction can be lifted while a guest plays. Existing slots must stay untouched.
  for (const restriction of ['read', 'write']) {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      reducedMotion: 'reduce',
    })
    page.setDefaultTimeout(10000)
    await page.addInitScript((blocked) => {
      const saved = window.localStorage
      const descriptor = Object.getOwnPropertyDescriptor(window, 'localStorage')
      const write = Storage.prototype.setItem
      window.restoreStorage = () => {
        if (descriptor) Object.defineProperty(window, 'localStorage', descriptor)
        Storage.prototype.setItem = write
      }
      const prefix = location.pathname.includes('/dev/') ? 'minefarer.dev:' : ''
      saved.setItem(prefix + 'minefarer.adventure.v1', '{"version":70}')
      if (blocked === 'read')
        Object.defineProperty(window, 'localStorage', {
          configurable: true,
          get() {
            throw new DOMException('Blocked', 'SecurityError')
          },
        })
      else
        Storage.prototype.setItem = function () {
          throw new DOMException('Full', 'QuotaExceededError')
        }
    }, restriction)
    await page.goto(base + '?lang=zh')
    await page.locator('[data-adventure="new"]').click()
    if (restriction === 'write') await page.locator('[data-play-slot="2"]').click()
    await page.locator('[data-guest-start]').click()
    await page.locator('[data-story-scene=awakening]').waitFor({ state: 'attached' })
    assert.equal(new URL(page.url()).searchParams.get('guest'), '1')
    assert.ok(await page.locator('.story-main > [role=alert]').count())
    await page.evaluate(() => window.restoreStorage())
    for (
      let i = 0;
      i < 12 && (await page.locator('[data-story-action="dialogue"]').isVisible());
      i++
    )
      await page.locator('[data-story-action="dialogue"]').click()
    assert.equal(
      await page.evaluate(() => {
        const prefix = location.pathname.includes('/dev/') ? 'minefarer.dev:' : ''
        return (
          Object.keys(localStorage).filter((k) => k.startsWith(prefix + 'minefarer.adventure.'))
            .length === 1 &&
          localStorage.getItem(prefix + 'minefarer.adventure.v1') === '{"version":70}'
        )
      }),
      true,
    )
    await page.close()
    console.log('Guest adventure remains isolated with blocked ' + restriction)
  }
  for (const width of [390, 1440]) {
    const page = await browser.newPage({
      viewport: { width, height: 850 },
      reducedMotion: 'reduce',
    })
    page.setDefaultTimeout(12000)
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(base + '?lang=zh')
    await page.locator('.title-world.ready').waitFor()
    await page.locator('[data-display]').click()
    for (const [name, value] of [
      ['uiSize', '120'],
      ['fontSize', '135'],
      ['fps', '30'],
    ])
      await page.locator('select[name=' + name + ']').selectOption(value)
    for (const name of ['music', 'effects']) {
      const input = page.locator('input[name=' + name + ']')
      await input.scrollIntoViewIfNeeded()
      const b = await input.boundingBox()
      for (const [x, v] of [
        [b.x + b.width - 1, '100'],
        [b.x + 1, '0'],
      ]) {
        await page.mouse.click(x, b.y + b.height / 2)
        assert.equal(await input.inputValue(), v)
        assert.equal(await input.evaluate((el) => el.nextElementSibling.textContent), v + '%')
        assert.equal(
          await input.evaluate((el) => getComputedStyle(el).getPropertyValue('--volume')),
          v + '%',
        )
        assert.equal(await input.evaluate((el) => getComputedStyle(el).paddingLeft), '0px')
      }
    }
    await page.keyboard.press('Escape')
    await page.locator('.destination-free').click()
    await page.locator('.title-world.ready').waitFor()
    for (const mode of ['classic', 'twin', 'survey', 'sonar']) {
      await page.locator('a[href*="ruleset=' + mode + '"]').click()
      await page.locator('.board.has-table').first().waitFor()
      assert.equal(await page.locator('.board.has-table').count(), mode === 'twin' ? 2 : 1)
      const canvas = page.locator('.free-landscape')
      assert.equal(await canvas.count(), 1)
      assert.equal(
        await canvas.evaluate(
          (el) =>
            el.clientHeight === window.innerHeight &&
            el.clientWidth === window.innerWidth &&
            Boolean(el.getContext('webgl2')),
        ),
        true,
      )
      assert.equal(await page.locator('.introduction,.site-footer').count(), 0)
      const idle = await canvas.evaluate(async (el) => {
        const gl = el.getContext('webgl2')
        const draw = gl.drawElementsInstanced
        let draws = 0
        gl.drawElementsInstanced = function (...args) {
          draws++
          return draw.apply(this, args)
        }
        const wait = async (count) => {
          for (let i = 0; i < count; i++)
            await new Promise((resolve) => requestAnimationFrame(resolve))
        }
        try {
          window.dispatchEvent(new Event('resize'))
          await wait(10)
          const requested = draws
          await wait(10)
          return { active: requested > 0, idle: draws - requested }
        } finally {
          gl.drawElementsInstanced = draw
        }
      })
      assert.deepEqual(idle, { active: true, idle: 0 }, mode)
      assert.equal(
        await page
          .locator('.free-header')
          .evaluate((el) => el.getBoundingClientRect().right <= innerWidth),
        true,
      )
      if (mode === 'classic') {
        await page.locator('[data-display]').click()
        assert.equal(await page.locator('[name=effects]').inputValue(), '0')
        assert.equal(await page.locator('[name=fps]').inputValue(), '30')
        await page.locator('[name=fps]').selectOption('0')
        await page.keyboard.press('Escape')
      }
      await page.locator('.route-back').click()
    }
    await page.reload()
    await page.locator('[data-display]').click()
    assert.equal(await page.locator('[name=fps]').inputValue(), '0')
    assert.equal(await page.locator('[name=uiSize]').inputValue(), '120')
    assert.equal(await page.locator('[name=fontSize]').inputValue(), '135')
    assert.deepEqual(errors, [])
    await page.close()
    console.log('Audio endpoints, sizing, frame limit and GPU boards passed at ' + width)
  }
} finally {
  await browser.close()
}
