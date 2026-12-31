import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.GAME_URL || 'http://127.0.0.1:4822/minefarer/'
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
const key = (base.includes('/dev/') ? 'minefarer.dev:' : '') + 'minefarer.adventure.v1'
const errors = []
mkdirSync('.native/performance-screenshots', { recursive: true })

/** Observe actual oscillator scheduling while preserving the browser's activation rules. */
async function pageWithAudio(options = {}) {
  const page = await browser.newPage(options)
  page.on('pageerror', (error) => errors.push(error.message))
  await page.addInitScript(() => {
    window.speechNotes = []
    const create = AudioContext.prototype.createOscillator
    AudioContext.prototype.createOscillator = function () {
      const oscillator = create.call(this)
      const set = oscillator.frequency.setValueAtTime.bind(oscillator.frequency)
      oscillator.frequency.setValueAtTime = (frequency, time) => {
        window.speechNotes.push(frequency)
        return set(frequency, time)
      }
      return oscillator
    }
  })
  return page
}

/** Read the durable save to prove presentation does not create game actions or rewards. */
async function save(page) {
  return page.evaluate((storageKey) => JSON.parse(localStorage.getItem(storageKey)), key)
}

/** Wait for a complete sentence, not a fixed typewriter duration. */
async function complete(page) {
  await page.waitForFunction(() => {
    const line = document.querySelector('[data-story-dialogue-line]')
    return (
      line &&
      (!line.querySelector('[data-dialogue-text]') ||
        line.querySelector('[data-dialogue-text]').textContent === line.getAttribute('aria-label'))
    )
  })
}

try {
  const page = await pageWithAudio({ viewport: { width: 1440, height: 1000 } })
  await page.goto(`${base}?lang=zh`)
  await page.locator('[data-adventure="new"]').click()
  await page.locator('[data-play-slot="1"]').click()
  await page.locator('[data-story-scene]').waitFor({ state: 'attached' })
  await page.locator('.story-awakening').waitFor()
  assert.equal(await page.locator('.story-main').evaluate((el) => el.inert), true)
  const initial = await save(page)
  // Choosing a save creates a new document. Activation belongs to a gesture on that document.
  await page.locator('[data-story-action="wake"]').click()
  await complete(page)
  const dialogue = page.locator('dialog.story-dialogue[open]')
  assert.equal(await dialogue.getAttribute('data-cast'), 'player')
  assert.equal(
    await dialogue.evaluate((el) => getComputedStyle(el, '::backdrop').backdropFilter),
    'none',
  )
  assert.ok((await page.evaluate(() => window.speechNotes)).includes(980))
  await page.screenshot({ path: '.native/performance-screenshots/awakening.png' })
  const next = page.locator('[data-story-action="dialogue"]')
  await next.click()
  await page.waitForFunction(() => window.speechNotes.includes(720))
  assert.equal(await dialogue.getAttribute('data-cast'), 'lumi')
  const canvas = await page.locator('.field-surface canvas').first().elementHandle()
  await complete(page)
  assert.deepEqual((await save(page)).story.travel, initial.story.travel)
  assert.equal(
    await page.locator('[data-story-speaker="lumi"]').getAttribute('data-active'),
    'true',
  )
  for (const [cast, gesture] of [
    ['player', 'inspect'],
    ['lumi', 'startle'],
  ]) {
    await next.click()
    await complete(page)
    assert.equal(await dialogue.getAttribute('data-cast'), cast)
    assert.equal(await dialogue.getAttribute('data-gesture'), gesture)
  }
  await next.click()
  await dialogue.waitFor({ state: 'detached' })
  assert.deepEqual((await save(page)).story.quests.accepted, ['reach-camp'])
  await page.reload()
  await page.locator('.field-anchor[data-field-target="12"]').waitFor({ state: 'attached' })
  await page.locator('.field-surface canvas').first().waitFor()
  assert.equal(await page.locator('.story-awakening').count(), 0)
  await page.locator('[data-field-action=settings]').click()
  await page.locator('[data-main-menu]').click()
  const left = await page.evaluate(() => window.speechNotes.length)
  await page.waitForTimeout(500)
  assert.equal(await page.evaluate(() => window.speechNotes.length), left)
  await canvas.dispose()
  await page.close()

  for (const skip of ['click', 'keyboard', 'reduce']) {
    const opening = await pageWithAudio({ viewport: { width: 390, height: 844 }, hasTouch: true })
    await opening.goto(`${base}?page=story&lang=zh`)
    await opening.locator('.story-awakening').waitFor()
    if (skip === 'click') await opening.locator('[data-story-action="wake"]').tap()
    else if (skip === 'keyboard') await opening.keyboard.press('Escape')
    else await opening.emulateMedia({ reducedMotion: 'reduce' })
    await opening.locator('.story-awakening').waitFor({ state: 'detached' })
    assert.ok(!(await save(opening)).story.quests.completed.length)
    if (skip === 'reduce') {
      assert.equal(await opening.locator('[data-dialogue-text]').count(), 0)
      await complete(opening)
      assert.equal(
        await opening.evaluate(
          () => document.getAnimations().filter((a) => a.playState === 'running').length,
        ),
        0,
      )
    }
    await opening.close()
  }

  // Town and free-mode inputs run through terraces.mjs and shared-styles.mjs.
  assert.deepEqual(errors, [])
  console.log(
    'Physical dialogue, both voices, save isolation, skip, reduced motion and route cleanup passed.',
  )
} finally {
  await browser.close()
}
