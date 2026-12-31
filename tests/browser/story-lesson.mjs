import { checkpointStory } from '../../.native/tests/src/game/story-checkpoint.js'
import { legacyStoryRoute } from '../../.native/tests/src/game/story.js'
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
  await page.locator('.world-loading').waitFor({ state: 'detached' })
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
      rail: document.querySelector('.field-tools').getBoundingClientRect().left,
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
    geometry.box.left >= 0 && geometry.box.right <= Math.min(geometry.width, geometry.rail),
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
    await fallback.locator('.bestiary-control').tap()
    await fallback.locator('.field-bestiary[open]').waitFor()
    await fallback.keyboard.press('Escape')
    await fallback.locator('.traveler-sheet').tap()
    await fallback.locator('.gear-sheet[open]').waitFor()
    await fallback.keyboard.press('Escape')
    await fallback.locator('.wild-track[data-animal="1"]').press('Enter')
    assert.equal(await fallback.locator('[data-move="begin"]').count(), 0)
    const grid = fallback.locator('.wild-grid')
    await grid.waitFor()
    assert.equal(await fallback.locator('.wild-ground canvas').count(), 0)
    assert.ok((await grid.boundingBox()).width > 240)
    const cell = grid.locator('.closed:enabled').first()
    await fallback.locator('[data-move="flag"]').tap()
    await cell.tap()
    assert.equal(await grid.locator('.flag').count(), 1)
    assert.equal(await fallback.locator('[data-move="leave"]').count(), 0)
  } finally {
    await fallback.close()
  }
}

/** The opening chase interrupts a long walk, then lets Lumi lead the party away. */
async function flight(page, key) {
  const trailBoard = legacyStoryRoute(false).visited[1]
  const world = checkpointStory({ ...trailBoard, player: trailBoard.board.exit, visited: [] })
  await page.evaluate(
    ({ k, world }) => {
      const save = JSON.parse(localStorage.getItem(k))
      save.story.travel.world = world
      const trail = save.story.travel.trail
      trail.position = 25256
      trail.wildlife = {
        clock: 0,
        members: [
          [1, -1, 0, 150, 1],
          [55, 25050, 13, 0, 3],
        ],
      }
      localStorage.setItem(k, JSON.stringify(save))
    },
    { k: key, world },
  )
  await page.addInitScript(() => {
    window.loopLengths = []
    const original = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop) window.loopLengths.push(this.loopEnd - this.loopStart)
      return original.apply(this, args)
    }
  })
  await page.reload()
  const position = () => page.locator('.field-steps').getAttribute('data-position')
  const panel = page.locator('dialog.wild-battle[open]')
  await page.locator('.field-surface canvas').first().waitFor()
  await page.locator('[data-animal="55"]').press('Enter')
  assert.equal(await position(), '25256')
  assert.equal(await panel.count(), 0)
  await page.waitForFunction(() => window.loopLengths.length)
  assert.deepEqual(await page.evaluate(() => window.loopLengths), [40])
  await page.locator('[data-toward="approach"]').press('Enter')
  await page.locator('[data-animal="55"][data-alert]').waitFor({ state: 'attached' })
  assert.equal(await panel.count(), 0)
  assert.deepEqual(await page.evaluate(() => window.loopLengths), [40])
  await panel.locator('.guide-flight').waitFor()
  assert.equal(await panel.getAttribute('data-position'), '25257')
  assert.equal(await panel.getAttribute('data-escape'), '25261')
  assert.equal(await panel.locator('[data-move="attack"]').count(), 0)
  await page.waitForFunction(() => window.loopLengths.includes(12))
  assert.deepEqual(await page.evaluate(() => window.loopLengths), [40, 48, 12])
  const enemy = await panel.getAttribute('data-enemy-cell')
  await panel.locator('[data-wild-cell="25260"]').press('Enter')
  await page.waitForFunction(
    () => document.querySelector('.wild-battle')?.dataset.position === '25260',
  )
  await panel.locator('[data-move=end]').press('Enter')
  const next = await panel.getAttribute('data-enemy-cell')
  assert.notEqual(next, enemy)
  const escape = await panel.getAttribute('data-escape')
  assert.ok(escape)
  await panel.locator('[data-wild-cell="' + escape + '"]').press('Enter')
  await panel.waitFor({ state: 'detached' })
  await page.waitForFunction(() => window.loopLengths.at(-1) === 40)
  assert.equal(await position(), escape)
  assert.equal(await page.locator('[data-animal="55"]').getAttribute('data-at'), next)
  await page.reload()
  await page.locator('.field-surface canvas').first().waitFor()
  assert.equal(await position(), escape)
  assert.equal(await page.locator('[data-animal="55"]').getAttribute('data-at'), next)
}

/** Exercise keyboard entry, immediate re-entry after retreat, and settlement on the first trail. */
async function encounter(page, language, width, touch) {
  const track = page.locator('.wild-track[data-animal="1"]')
  const panel = page.locator('dialog.wild-battle[open]')
  const move = (name) => panel.locator(`[data-move="${name}"]`)
  const surface = page.locator('.field-surface canvas').first()
  const canvas = await surface.elementHandle()
  const rail = page.locator('.field-tools')
  const book = rail.locator('.bestiary-control')
  await rail.locator('.traveler-sheet').waitFor()
  // Another input can rebuild the stage before the queued native close event fires.
  assert.ok(
    await book.evaluate((button, original) => {
      button.click()
      const journal = document.querySelector('.field-bestiary')
      if (!journal.contains(original)) return false
      journal.querySelector('header button').click()
      return !!original.closest('.field-surface') && !document.querySelector('.boardStill')
    }, canvas),
  )
  const banner = await page.locator('.story-banner').boundingBox()
  const tasks = await page.locator('.story-sidebar').boundingBox()
  assert.ok(banner.x + banner.width < tasks.x)
  assert.ok(tasks.y + tasks.height < (await rail.boundingBox()).y)
  await book.click()
  assert.equal(await page.locator('.field-bestiary [data-species]').count(), 0)
  await page.keyboard.press('Escape')
  await track.press('Enter')
  await panel.waitFor()
  assert.equal(await panel.locator('canvas,details').count(), 0)
  const cell = (i) => panel.locator('[data-wild-cell="' + i + '"]')
  const animal = Number(await track.getAttribute('data-at'))
  const start = animal - 208
  assert.equal(await page.locator('.field-steps').getAttribute('data-position'), String(start))
  assert.ok((await cell(start).innerText()).includes('♟'))
  assert.equal(await move('attack').isDisabled(), true)
  await cell(animal - 4 * 208).press('f')
  await cell(animal + 1).press('Enter')
  assert.equal(await panel.getAttribute('data-hp'), '8')
  assert.equal(await move('begin').count(), 0)
  assert.equal(await move('leave').count(), 0)
  await page.keyboard.press('Escape')
  const settings = page.locator('.field-settings[open]')
  await settings.waitFor()
  const turn = await panel.getAttribute('data-turn')
  const label = await move('end').innerText()
  const locale = settings.locator('select[name="language"]')
  await locale.selectOption(language === 'zh' ? 'en' : 'zh')
  assert.notEqual(await move('end').innerText(), label)
  await locale.selectOption(language)
  assert.equal(await move('end').innerText(), label)
  assert.equal(await panel.getAttribute('data-turn'), turn)
  assert.equal(await panel.getAttribute('data-hp'), '8')
  await page.keyboard.press('Escape')
  await page.locator('.field-settings[open]').waitFor({ state: 'detached' })
  assert.equal(await panel.getAttribute('data-position'), String(animal + 1))
  assert.equal(await cell(animal - 4 * 208).evaluate((el) => el.classList.contains('flag')), true)
  assert.ok(
    await surface.evaluate(
      (el, original) => el === original && !el.getContext('webgl2').isContextLost(),
      canvas,
    ),
  )
  await page.screenshot({
    path: '.native/story-lesson-screenshots/' + language + '-' + width + '-encounter.png',
  })
  await move('end').press('Enter')
  if (touch) await move('attack').tap()
  else await move('attack').click()
  assert.match(await panel.locator('[data-record="1"]').innerText(), /40/)
  await panel.waitFor({ state: 'detached' })
  assert.equal(await track.count(), 0)
  assert.ok(await surface.evaluate((el, original) => el === original, canvas))
  await canvas.dispose()
  await page.reload()
  await page.locator('[data-story-scene="trail"]').waitFor()
  await book.click()
  const journal = page.locator('dialog.field-bestiary[open]')
  assert.equal(await journal.locator('[data-species]').count(), 1)
  assert.ok((await journal.locator('section').innerText()).includes('13'))
  await journal.locator('canvas').waitFor()
  await page.keyboard.press('Escape')
  await page.locator('.field-surface canvas').first().waitFor()
  assert.equal(await track.count(), 0)
  assert.equal(await page.locator('.story-hearts').innerText(), '♥♥♥')
}

try {
  for (const [width, language] of [
    [320, 'zh'],
    [320, 'ja'],
    [320, 'en'],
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
    // Use a measured feeding ground to exercise repeatable input after verifying travel.
    const storageKey = base.includes('/dev/')
      ? 'minefarer.dev:minefarer.adventure.v1'
      : 'minefarer.adventure.v1'
    if (width === 1440) await flight(page, storageKey)
    await page.evaluate((key) => {
      const save = JSON.parse(localStorage.getItem(key))
      save.story.travel.trail.position = 24633
      save.story.inventory.hero = { combatXP: 0, forged: ['paring'], worn: ['paring'] }
      save.story.travel.trail.wildlife = {
        clock: 0,
        members: [
          [1, 24841, 13, 45, 0],
          [55, -1, 0, 200, 0],
        ],
      }
      localStorage.setItem(key, JSON.stringify(save))
    }, storageKey)
    await page.reload()
    await page.locator('.in-field .wild-track[data-animal="1"]').waitFor({ state: 'attached' })
    if (width === 390) await flatEncounter(page)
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
