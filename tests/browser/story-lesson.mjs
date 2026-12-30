import { walkCountry } from './walk-country.mjs'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.GAME_URL || 'http://127.0.0.1:5173/minefarer/'
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
mkdirSync('.native/story-lesson-screenshots', { recursive: true })

/** Let the conversation finish normally; the action card should appear only afterwards. */
async function dialogue(page) {
  for (let i = 0; i < 30 && (await page.locator('dialog.story-dialogue[open]').count()); i++) {
    assert.equal(await page.locator('[data-story-lesson]').count(), 0)
    await page.locator('[data-story-action="dialogue"]').click()
  }
  assert.equal(await page.locator('dialog.story-dialogue[open]').count(), 0)
}

/** Check the visible card does not obscure the target, overflow the screen or cover the dock. */
async function guide(page, step, index) {
  const card = page.locator(`[data-story-lesson="${step}"]`)
  await card.waitFor({ state: 'visible' })
  await page.locator('.field-surface canvas').first().waitFor()
  await page.waitForFunction(
    (i) =>
      document.querySelector('.field-anchor')?.dataset.fieldTarget === String(i) &&
      document.querySelector('.field-anchor').offsetWidth > 0,
    index,
  )
  await page.waitForTimeout(80)
  const geometry = await card.evaluate((element) => {
    const box = element.getBoundingClientRect()
    const target = document.querySelector('.campaign-lesson-target').getBoundingClientRect()
    const dock = document.querySelector('.story-dock').getBoundingClientRect()
    return {
      box: box.toJSON(),
      target: target.toJSON(),
      width: innerWidth,
      dock: dock.top,
      visible: !element.hidden,
      fits: element.querySelector('p').getBoundingClientRect().bottom <= box.bottom - 5,
      targetIndex: document.querySelector('.campaign-lesson-target').dataset.fieldTarget,
      overlap:
        box.left < target.right &&
        box.right > target.left &&
        box.top < target.bottom &&
        box.bottom > target.top,
    }
  })
  assert.equal(geometry.targetIndex, String(index))
  assert.equal(geometry.visible, true)
  assert.equal(geometry.fits, true, JSON.stringify(geometry))
  assert.equal(geometry.overlap, false, JSON.stringify(geometry))
  assert.ok(
    geometry.box.left >= 0 && geometry.box.right <= geometry.width,
    JSON.stringify(geometry),
  )
  assert.ok(geometry.box.top >= 0 && geometry.box.bottom <= geometry.dock, JSON.stringify(geometry))
}

/** Send an actual held touch to exercise the same pointer lifecycle as a phone. */
async function mark(page, index, touch) {
  const bounds = await page.locator(`.field-anchor[data-field-target="${index}"]`).boundingBox()
  if (!touch)
    return page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2, {
      button: 'right',
    })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 }],
  })
  await page.waitForTimeout(580)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await cdp.detach()
}

/** A device without WebGL must still have a visible, playable tactical board. */
async function flatEncounter(page) {
  const fallback = await browser.newPage({
    hasTouch: true,
    viewport: { width: 390, height: 720 },
    reducedMotion: 'reduce',
    storageState: await page.context().storageState(),
  })
  try {
    await fallback.addInitScript(() => {
      Object.defineProperty(window, 'WebGL2RenderingContext', { value: undefined })
    })
    await fallback.goto(page.url())
    await fallback.locator('.field-tools small').waitFor()
    await fallback.locator('.wild-track').press('Enter')
    await fallback.locator('[data-move="begin"]').tap()
    const grid = fallback.locator('.wild-grid')
    await grid.waitFor()
    assert.equal(await fallback.locator('.wild-ground canvas').count(), 0)
    assert.ok((await grid.boundingBox()).width > 240)
    const cell = grid.locator('[data-wild-cell="12"]')
    await fallback.locator('[data-move="flag"]').tap()
    await cell.tap()
    assert.ok(await cell.evaluate((el) => el.classList.contains('flag')))
    await fallback.locator('[data-move="leave"]').tap()
    assert.equal(await fallback.locator('.wild-battle').count(), 0)
  } finally {
    await fallback.close()
  }
}

/** Exercise keyboard entry, immediate re-entry after retreat, and settlement on the first trail. */
async function encounter(page, language, width, touch) {
  const track = page.locator('.wild-track')
  const panel = page.locator('dialog.wild-battle[open]')
  const move = (name) => panel.locator(`[data-move="${name}"]`)
  const surface = panel.locator('.wild-ground.rendered canvas').first()

  await track.press('Enter')
  await move('begin').press('Enter')
  const arena = await surface.evaluateHandle((canvas) => canvas.getContext('webgl2'))
  await page.keyboard.press('Escape')
  assert.ok(await arena.evaluate((gl) => gl.isContextLost()))
  await arena.dispose()
  await track.press('Enter')
  await move('begin').press('Enter')
  assert.ok(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth))
  await surface.waitFor()
  await page.screenshot({
    path: `.native/story-lesson-screenshots/${language}-${width}-encounter.png`,
  })
  const cell = (i) => panel.locator('[data-wild-cell="' + i + '"]')
  assert.equal(await move('attack').isDisabled(), true)
  await cell(12).press('f')
  await cell(20).press('f')
  assert.ok(await cell(13).evaluate((el) => el.classList.contains('open')))
  await cell(11).press('Enter')
  await move('end').press('Enter')
  await cell(10).press('Enter')
  await cell(9).press('Enter')
  await cell(2).press('Enter')
  await move('end').press('Enter')
  if (touch) await move('attack').tap()
  else await move('attack').press('Enter')
  assert.equal(await panel.locator('.wild-grid button:enabled').count(), 0)
  await move('leave').press('Enter')
  assert.equal(await track.count(), 0)
  await page.reload()
  await page.locator('[data-story-scene="trail"]').waitFor()
  assert.equal(await track.count(), 0)
  assert.equal(await page.locator('.story-hearts').innerText(), '♥♥♥')
}

try {
  for (const [width, language] of [
    [320, 'zh'],
    [320, 'ja'],
    [390, 'en'],
    [1440, 'zh'],
  ]) {
    const touch = width < 500
    const page = await browser.newPage({
      viewport: { width, height: 900 },
      hasTouch: touch,
      reducedMotion: 'reduce',
    })
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.goto(`${base}?page=story&lang=${language}`)
    await dialogue(page)
    await guide(page, 'inspect', 12)
    await page.locator('.story-quest-reveal').waitFor({ state: 'detached' })
    await page.screenshot({
      path: `.native/story-lesson-screenshots/${language}-${width}-inspect.png`,
    })
    const inspect = await page.locator('.field-anchor').boundingBox()
    const pointer = touch ? page.touchscreen : page.mouse
    if (touch) await pointer.tap(inspect.x + inspect.width / 2, inspect.y + inspect.height / 2)
    else await pointer.click(inspect.x + inspect.width / 2, inspect.y + inspect.height / 2)
    await dialogue(page)
    await guide(page, 'flag', 22)

    // Reload resumes the action, and visiting the journal removes its scene-only overlay.
    await page.reload()
    await dialogue(page)
    await guide(page, 'flag', 22)
    await page.setViewportSize({ width, height: 600 })
    await guide(page, 'flag', 22)
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await page.waitForTimeout(100)
    await page.setViewportSize({ width, height: 900 })
    await page.evaluate(() => window.scrollTo(0, 0))
    await guide(page, 'flag', 22)
    await page.locator('[data-story-action="tasks"]').click()
    assert.equal(await page.locator('[data-story-lesson]').count(), 0)
    await page.locator('[data-story-action="close-panel"]').click()
    await guide(page, 'flag', 22)
    await mark(page, 22, touch)
    await dialogue(page)
    await guide(page, 'open', 21)
    await page.screenshot({
      path: `.native/story-lesson-screenshots/${language}-${width}-open.png`,
    })
    await mark(page, 21, touch)
    await dialogue(page)
    await guide(page, 'travel', 34)
    await page.screenshot({
      path: `.native/story-lesson-screenshots/${language}-${width}-travel.png`,
    })

    for (const index of [32, 34]) {
      await page.locator(`[data-story-cell="${index}"]`).press('Enter')
      await dialogue(page)
    }
    await walkCountry(page, 'trail')
    await dialogue(page)
    await page
      .locator('.region-arrival[data-region=trail]')
      .waitFor({ state: 'attached', timeout: 2200 })
    await page.locator('[data-story-scene="trail"]').waitFor()
    assert.equal(await page.locator('[data-story-lesson]').count(), 0)
    assert.equal(await page.locator('.story-hearts').innerText(), '♥♥♥')
    if (language === 'en') await flatEncounter(page)
    await encounter(page, language, width, touch)
    assert.deepEqual(errors, [])
    await page.close()
    console.log(
      `Prologue guide ${width}px ${language}: four real actions, touch/right-click, resume, journal and exit passed`,
    )
  }
} finally {
  await browser.close()
}
