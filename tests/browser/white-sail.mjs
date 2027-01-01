import assert from 'node:assert/strict'
import { FakeRuntime, MemoryStorage } from '../../.native/tests/tests/helpers.js'
import { readyWreck } from '../../.native/tests/tests/wreck-helpers.js'
import { ExpeditionSession } from '../../.native/tests/src/application/expedition-session.js'
import { StorySession } from '../../.native/tests/src/application/story-session.js'
import { VariantRepository } from '../../.native/tests/src/persistence/variant-repository.js'
import { createRequire } from 'node:module'
import { solveWheel } from '../../.native/tests/tests/mill-helpers.js'
import { defeatTide } from '../../.native/tests/tests/tide-helpers.js'
import { riverFinale } from '../../.native/tests/src/game/white-sail.js'
import { campaignProgress, updateCampaign } from '../../.native/tests/src/game/campaign-catalog.js'
import { recordStoryFacts } from '../../.native/tests/src/game/story-quests.js'
import { createStoryRun } from '../../.native/tests/src/game/story.js'
import { checkpointStory } from '../../.native/tests/src/game/story-checkpoint.js'
const disk = new MemoryStorage(),
  repo = new VariantRepository(disk)
const camp = readyWreck(repo)
const old = repo.expedition()
let campaign = old.campaign
for (const [id, scene] of [
  ['broken-causeway', 'causeway-end'],
  ['borrowed-lane', 'lane-end'],
])
  campaign = updateCampaign(campaign, {
    ...campaignProgress(campaign, id),
    cleared: true,
    scenes: [scene],
  })
repo.saveExpedition({ ...old, campaign })
camp.saveStory(
  recordStoryFacts(
    { ...camp.story, world: checkpointStory({ ...createStoryRun(13), player: 24 }) },
    ['causeway-cleared', 'lane-cleared', 'reed-camp-settled', 'ferry-lead'],
  ),
)
let story = new StorySession(camp)
const save = () => disk.getItem('minesweeper.variants.v1.expedition')
const out = {}
for (const [name, cell, solve] of [
  ['waterwheel', 50, solveWheel],
  ['white-sail', 102, defeatTide],
]) {
  assert.ok(story.dispatch({ type: 'visit', index: cell }))
  out[name + '-gate'] = save()
  const stage = new ExpeditionSession(repo.forCampaign(name), new FakeRuntime())
  assert.ok(stage.start('explorer', []))
  while (stage.run.phase !== 'won') {
    const intro = riverFinale(stage.run, stage.stageProgress)
    const slug = name + stage.run.floor

    stage.completeCampaignScene(intro)

    const moves = solve(stage.run)
    for (let i = 0; i < moves.length; i++) {
      const action = moves[i]
      if (i === moves.length - 1) {
        out[slug + '-finish'] = save()
      }
      if (action.type === 'interact' && !out[slug + '-pin']) {
        out[slug + '-pin'] = save()
      }
      assert.ok(stage.dispatch(action))
    }
    if (stage.run.phase === 'reward')
      assert.ok(stage.dispatch({ type: 'relic', relic: stage.run.offers[0] }))
  }
  const end = riverFinale(stage.run, stage.stageProgress)
  out[end] = save()
  stage.completeCampaignScene(end)
  stage.returnToCamp()
  story = new StorySession(camp)
}
assert.ok(story.fastTravelCamp('reed-camp'))
out.town = save()

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE)
const base = process.env.GAME_URL || 'http://127.0.0.1:4175/minefarer/'
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'msedge',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 825 },
    hasTouch: true,
    reducedMotion: 'reduce',
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const key = 'minefarer.adventure.v1'
  const open = async (name, lang = 'zh') => {
    const stage = /^(waterwheel|white-sail)\d/.exec(name)?.[1]
    await page.goto(base, { waitUntil: 'domcontentloaded' })
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [key, out[name]])
    await page.goto(
      base + (stage ? '?page=campaign&stage=' + stage : '?page=story') + '&lang=' + lang,
    )
    await page.locator('.field-surface canvas').first().waitFor()
  }
  const scene = (id) => page.locator('dialog[open][data-signal-scene="' + id + '"]')
  const advance = async (id) => {
    const bar = scene(id)
    await bar.waitFor()
    for (let n = 0; n < 36 && (await bar.count()); n++)
      await bar.locator('[data-signal-next]').tap()
    assert.equal(await bar.count(), 0)
  }
  const cell = (i) => page.locator('[data-side="a"] [data-cell="' + i + '"]')
  const reward = page.locator('dialog[open] .settlement-total')
  await open('waterwheel-gate', 'en')
  await page.locator('[data-story-campaign][href*="waterwheel"]').tap()
  await advance('wheel-entry')
  await page.setViewportSize({ width: 390, height: 820 })
  await open('waterwheel1-pin', 'ja')
  await cell(536).press('Enter')
  await page.locator('.current-held').first().waitFor({ state: 'attached' })
  await page.reload()
  await page.locator('.current-held').first().waitFor({ state: 'attached' })
  assert.equal(await scene('wheel-entry').count(), 0)
  await open('waterwheel2-finish')
  await cell(84).press('Enter')
  await advance('wheel-flood')
  assert.match(await reward.innerText(), /320/)
  await open('white-sail-gate', 'en')
  await page.locator('[data-story-campaign][href*="white-sail"]').tap()
  await advance('sail-rise')
  await page.locator('[data-guardian="tide"]').waitFor()
  await page.setViewportSize({ width: 1280, height: 825 })
  await open('white-sail1-finish')
  await page.locator('[data-control=attack]').first().tap()
  await advance('sail-release')
  assert.match(await reward.innerText(), /480/)
  for (const end of ['wheel-flood', 'sail-release']) {
    await open(end)
    await advance(end)
    await page.reload()
    await page.locator('.field-surface canvas').first().waitFor()
    assert.equal(await scene(end).count(), 0)
  }
  await open('town')
  const nia = page.locator('[data-story-cell="71"]')
  await nia.press('Enter')
  const choice = page.locator('.cart-choice')
  await choice.locator('strong').waitFor()
  await choice.locator('footer button[value=back]').tap()
  await choice.waitFor({ state: 'detached' })
  const progress = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)).story.quests, key)
  assert.ok(!(await progress()).facts.includes('ferry-sold'))
  await nia.press('Enter')
  await choice.locator('.field-accept').tap()
  await advance('sail-road')
  await page.reload()
  await page.locator('.field-surface canvas').first().waitFor()
  const p = await progress()
  assert.ok(p.facts.includes('ferry-sold'))
  assert.ok(p.facts.includes('chapter-two-cleared'))
  assert.ok(p.completed.includes('goose-cart'))
  assert.deepEqual(errors, [])
  console.log(
    'Mill controls, reload, Tidekeeper, one-time rewards and optional cart departure passed in three languages',
  )
} finally {
  await browser.close()
}
