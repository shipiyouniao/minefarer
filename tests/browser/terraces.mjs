import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readyChapterTwo } from '../../.native/tests/tests/recollection-helpers.js'
import { MemoryStorage } from '../../.native/tests/tests/helpers.js'
import { StorySession } from '../../.native/tests/src/application/story-session.js'
import { VariantRepository } from '../../.native/tests/src/persistence/variant-repository.js'
import { AdventureStorage } from '../../.native/tests/src/platform/adventure-storage.js'
import { recordStoryFacts } from '../../.native/tests/src/game/story-quests.js'
import { buildings } from '../../.native/tests/src/game/towns.js'
import { cropTime, extensionCost } from '../../.native/tests/src/game/house.js'
import { milestoneProgress } from '../../.native/tests/src/game/milestones.js'
import { RECOLLECTION_BOSSES } from '../../.native/tests/src/game/recollection.js'

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.GAME_URL || 'http://127.0.0.1:4173/minefarer/'
const key = 'minefarer.adventure.v1'
const storage = new MemoryStorage()
const repo = new VariantRepository(new AdventureStorage(storage))
const camp = readyChapterTwo(repo)
const story = new StorySession(camp)
assert.ok(story.travelNorthwest())
assert.ok(story.completeRegionalScene('reed-arrival'))
assert.ok(story.completeRegionalScene('ferry-lead'))
camp.saveStory(recordStoryFacts(camp.story, ['ferry-channel-cleared']), extensionCost)
const saved = repo.expedition()
repo.saveExpedition({
  ...saved,
  story: {
    ...saved.story,
    hero: { ...saved.story.hero, pastimes: { growing: 6, tools: ['hoe'] } },
  },
  camp: {
    ...saved.camp,
    milestones: {
      ...milestoneProgress(saved.camp),
      bossKinds: RECOLLECTION_BOSSES,
      hatchling: true,
    },
  },
})

const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' })
try {
  for (const [width, height, language] of [
    [320, 780, 'en'],
    [640, 360, 'ja'],
    [1440, 900, 'zh'],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: true,
      reducedMotion: 'reduce',
    })
    const errors = []
    page.setDefaultTimeout(8000)
    page.on('pageerror', (e) => errors.push(e.message))
    const slot = base.endsWith('/dev/') ? 'minefarer.dev:' + key : key
    await page.addInitScript(
      ({ slot, value }) => {
        if (!localStorage.getItem(slot)) localStorage.setItem(slot, value)
      },
      { slot, value: storage.getItem(key) },
    )
    const read = () => page.evaluate((slot) => JSON.parse(localStorage.getItem(slot)), slot)
    const visit = async (trade) => {
      await page.locator('[data-district]').tap()
      await page.locator('[data-trade="' + trade + '"]').tap()
      await page.locator('[data-leave-house]').waitFor()
    }
    const leave = async () => {
      await page.locator('[data-leave-house]').tap()
      await page.locator('[data-leave-house]').waitFor({ state: 'detached' })
    }
    const start = Date.now()
    await page.clock.setFixedTime(start)
    await page.goto(base + '?page=story&lang=' + language)
    await page.locator('.field-surface canvas').first().waitFor()
    const cash = (await read()).camp.supplies
    if (width === 1440) {
      const camera = page.locator('[data-field-action="follow"]')
      const settings = page.locator('[data-field-action="settings"]')
      const toggle = page.locator('.field-settings select[name=cameraFollow]')
      const close = page.locator('dialog.field-settings .field-accept')
      await settings.click()
      assert.equal(await toggle.inputValue(), 'false')
      await toggle.selectOption('true')
      await close.click()
      await page.reload()
      await page.locator('[data-field-action="follow"][aria-pressed="true"]').waitFor()
      await settings.click()
      assert.equal(await toggle.inputValue(), 'true')
      await toggle.selectOption('false')
      await close.click()
      await page.locator('[data-field-action="follow"][aria-pressed="false"]').waitFor()
      await camera.click()
      await page.locator('[data-neighbor="5"]').press('Enter')
      const conversation = page.locator('[data-signal-scene=neighbor]')
      await conversation.waitFor()
      assert.equal(await camera.getAttribute('aria-pressed'), 'false')
      assert.equal(await conversation.locator('#signal-speaker').textContent(), '沙恩')
      const at = (await read()).story.travel.trail.position
      assert.ok([1, 208].includes(Math.abs(at - (86 + 46 * 208))))
      await conversation.locator('[data-signal-next]').click()
      if (await conversation.isVisible()) await conversation.locator('[data-signal-next]').click()
      await page.keyboard.press('m')
      await page.locator('.world-sheet [data-symbol=fish]').first().waitFor()
      assert.ok(await page.locator('.world-sheet [data-symbol=shop]').count())
      await page.keyboard.press('Escape')
    }
    await visit('missions')
    await page.locator('[data-talk="equipment"]').tap()
    await page.locator('[data-camp-page="equipment"]').waitFor()
    const guild = buildings.find((b) => b.city === 'reed-camp' && b.trade === 'missions')
    assert.equal((await read()).story.travel.trail.position, guild.counters[1].service)
    await page.keyboard.press('Escape')
    await leave()
    await visit('fisher')
    await page.locator('[data-open-chest]').tap()
    assert.match(await page.locator('.trail-note h2').textContent(), /145/)
    await page.locator('.trail-note .field-accept').tap()
    assert.equal((await read()).camp.supplies, cash + 145)
    await leave()
    await visit('loft')
    await page.locator('[data-talk="carpenter"]').tap()
    await page.locator('.household .field-accept').tap()
    assert.equal((await read()).camp.supplies, cash + 145 - extensionCost)
    await leave()
    await visit('cottage')
    await page.locator('[data-house="cottage"]').tap()
    const decor = page.locator('.household select')
    assert.equal(await decor.count(), 6)
    await decor.last().selectOption('cabinet')
    await page.locator('[data-house="garden"]').tap()
    const plot = page.locator('.household .field-accept').first()
    await plot.tap()
    await page.reload()
    await page.locator('[data-house="garden"]').tap()
    assert.ok(await plot.isDisabled())
    await page.clock.setFixedTime(start + cropTime + 1)
    await plot.tap()
    const home = (await read()).story.inventory.hero.house
    assert.equal(home.decor[5], 'cabinet')
    assert.equal(home.radishes, 1)
    assert.equal(home.planted[0], 0)
    await leave()
    await visit('fisher')
    assert.equal(await page.locator('[data-open-chest]').count(), 0)
    await leave()
    const original = await page.locator('.field-surface canvas').first().elementHandle()
    await page.locator('.bestiary-control').tap()
    const journal = page.locator('.field-bestiary')
    for (const chapter of [1, 2]) {
      await journal.locator('[data-chapter="' + chapter + '"]').tap()
      const rows = journal.locator('[data-species]')
      // The crossing fixture includes a journal entry for the stag encountered on the trail.
      assert.deepEqual(
        await rows.evaluateAll((entries) => entries.map((row) => row.dataset.species)),
        chapter === 1
          ? [
              'stag',
              'hatchling',
              'bastion',
              'brood',
              'mirror',
              'magnetic',
              'clock',
              'echo',
              'matrix',
            ]
          : ['tide', 'keelcrab'],
      )
      for (const row of await rows.all()) {
        await row.tap()
        await journal.locator('.specimen-model button').last().tap()
        assert.ok(
          await journal
            .locator('canvas')
            .evaluate((el, before) => el === before && el.clientHeight > 40, original),
        )
      }
    }
    await page.keyboard.press('Escape')
    assert.ok(await original.evaluate((el) => !!el.closest('.field-surface')))
    await original.dispose()
    if (width === 1440) {
      await page.addInitScript(() => {
        Object.defineProperty(window, 'WebGL2RenderingContext', { value: undefined })
      })
      await page.reload()
      await page.locator('.field-tools small').waitFor({ state: 'attached' })
      assert.equal(await page.locator('.field-surface canvas').count(), 0)
      await page.locator('[data-neighbor="5"]').press('Enter')
      await page.locator('[data-signal-scene=neighbor]').waitFor()
      assert.equal(await page.locator('#signal-speaker').textContent(), '沙恩')
      const at = (await read()).story.travel.trail.position
      assert.ok([1, 208].includes(Math.abs(at - (86 + 46 * 208))))
    }
    assert.deepEqual(errors, [])
    await page.close()
    console.log(
      'Guild stairs, chests, furniture, crops and journal passed',
      width,
      height,
      language,
    )
  }
} finally {
  await browser.close()
}
