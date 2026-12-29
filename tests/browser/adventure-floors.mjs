import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { VariantRepository } from '../../.native/tests/src/persistence/variant-repository.js'
import { ExpeditionSession } from '../../.native/tests/src/application/expedition-session.js'
import { CampSession } from '../../.native/tests/src/application/camp-session.js'
import { StorySession } from '../../.native/tests/src/application/story-session.js'
import { actExpedition } from '../../.native/tests/src/game/expedition.js'
import { deduceMines } from '../../.native/tests/src/game/mine-deduction.js'
import { approachPath } from '../../.native/tests/src/game/dungeon-path.js'
import { relayReady } from '../../.native/tests/src/game/floor-circuits.js'
import { createStoryRun } from '../../.native/tests/src/game/story.js'
import { checkpointStory } from '../../.native/tests/src/game/story-checkpoint.js'
import {
  campaignProgress,
  updateCampaign,
  CAMPAIGN_STAGES,
} from '../../.native/tests/src/game/campaign-catalog.js'
import { recordStoryFacts } from '../../.native/tests/src/game/story-quests.js'
import { MemoryStorage, FakeRuntime } from '../../.native/tests/tests/helpers.js'
import { solveRescue, readyRescue } from '../../.native/tests/tests/rail-helpers.js'
import { solveObservatory } from '../../.native/tests/tests/observatory-helpers.js'
import { solveWaterway } from '../../.native/tests/tests/waterway-helpers.js'
import { readyFinale } from '../../.native/tests/tests/finale-fixtures.js'
import { solveFinale } from '../../.native/tests/tests/finale-helpers.js'
import { readyChapterTwo } from '../../.native/tests/tests/recollection-helpers.js'
import { solveFerry } from '../../.native/tests/tests/ferry-helpers.js'
import { exploreOldFerry } from '../../.native/tests/tests/old-ferry-helpers.js'
import { solvePressureFloor } from '../../.native/tests/tests/pressure-helpers.js'
import { readyWreck } from '../../.native/tests/tests/wreck-helpers.js'
import { solveCauseway } from '../../.native/tests/tests/causeway-helpers.js'
import { solveConvoy } from '../../.native/tests/tests/convoy-helpers.js'
import { solveKeelcrab } from '../../.native/tests/tests/keelcrab-helpers.js'
const repositoryKey = 'minesweeper.variants.v1.expedition'
/** Start at the same physical door as the gallery tutorial. */
function towerDoor(repo) {
  const camp = new CampSession(repo),
    world = createStoryRun(7)
  camp.saveStory({
    ...camp.story,
    arrived: false,
    completed: ['reach-camp', 'meet-guide', 'survey-road', 'repair-lift', 'reach-tower'],
    world: checkpointStory({ ...world, player: world.board.exit }),
    dialogue: { completed: ['quarry-lead', 'lift-repaired', 'tower-arrival'], active: null },
    mapOwned: true,
    journal: null,
  })
}

/** Solve the two tower stages using visible numbers and any ready relay. */
function towerPlan(run) {
  const actions = []
  const apply = (action) => {
    const next = actExpedition(run, action)
    if (next === run) return false
    run = next
    actions.push(action)
    return true
  }
  for (let floor = 1; floor <= 3; floor++) {
    for (let turn = 0; turn < 200 && run.phase === 'exploring'; turn++) {
      let changed = false
      const known = deduceMines(run.game, run.walls)
      for (const index of known.mines)
        if (run.game.cells[index].visibility === 'hidden')
          changed = apply({ type: 'flag', index }) || changed
      for (const index of known.safe)
        if (
          index !== run.exit &&
          run.game.cells[index].visibility === 'hidden' &&
          approachPath(run, index)
        )
          changed = apply({ type: 'reveal', index }) || changed
      for (const relay of run.circuits?.relays ?? [])
        if (relayReady(run, relay))
          changed = apply({ type: 'interact', index: relay.index }) || changed
      if (!changed) break
    }
    if (run.circuits?.record != null) apply({ type: 'move', index: run.circuits.record })
    apply({
      type: run.game.cells[run.exit].visibility === 'hidden' ? 'reveal' : 'move',
      index: run.exit,
    })
    if (run.phase === 'exploring') apply({ type: 'move', index: run.exit })
    assert.equal(run.phase, floor === 3 ? 'won' : 'reward')
    if (floor < 3)
      apply(run.offers[0] ? { type: 'relic', relic: run.offers[0] } : { type: 'descend' })
  }
  return actions
}

// Exercise every accepted floor transition. Snapshot entry journals before any actions on that floor.
const fixtures = []
for (const { id, floors } of CAMPAIGN_STAGES) {
  const storage = new MemoryStorage(),
    repo = new VariantRepository(storage)
  let camp
  const progress = (stage, scenes = []) => {
    let s = repo.expedition()
    repo.saveExpedition({
      ...s,
      campaign: updateCampaign(s.campaign, {
        ...campaignProgress(s.campaign, stage),
        cleared: true,
        scenes,
        lesson: 4,
      }),
    })
  }
  if (['tower-galleries', 'tower-relay'].includes(id)) {
    towerDoor(repo)
    if (id === 'tower-relay') progress('tower-galleries', ['tower-response'])
  } else if (id === 'quarry-rescue') camp = readyRescue(repo)
  else if (
    ['ridge-observatory', 'old-waterway', 'tower-control', 'northwest-bastion'].includes(id)
  ) {
    camp = readyFinale(repo)
    if (id === 'northwest-bastion') {
      progress('tower-control', ['control-restored'])
      camp.saveStory(
        recordStoryFacts(
          { ...camp.story, world: checkpointStory({ ...createStoryRun(9), player: 16 }) },
          ['west-line-restored', 'west-shortcut'],
        ),
      )
    } else if (id === 'tower-control')
      camp.saveStory({
        ...camp.story,
        world: checkpointStory({ ...createStoryRun(7), player: 34 }),
      })
    else {
      const target = id === 'ridge-observatory' ? 86 : 81
      camp.saveStory({
        ...camp.story,
        world: checkpointStory({ ...createStoryRun(3), player: target }),
      })
      const save = repo.expedition()
      repo.saveExpedition({
        ...save,
        campaign: {
          ...save.campaign,
          stages: save.campaign.stages.filter(
            (x) => x.id !== 'old-waterway' && (x.id !== 'ridge-observatory' || target === 81),
          ),
        },
      })
    }
    camp.acceptDiscoveredRoutes()
  } else if (['reed-channels', 'pressure-cove'].includes(id)) {
    camp = readyChapterTwo(repo)
    const s = new StorySession(camp)
    assert.ok(
      s.travelNorthwest() &&
        s.completeRegionalScene('reed-arrival') &&
        s.completeRegionalScene('ferry-lead') &&
        s.moveCamp(50),
    )
    if (id === 'pressure-cove') {
      const f = new ExpeditionSession(repo.forCampaign('reed-channels'), new FakeRuntime())
      assert.ok(f.start('explorer', []))
      f.completeCampaignScene('ferry-entry')
      for (const a of solveFerry().actions) assert.ok(f.dispatch(a))
      f.completeCampaignScene('ferry-end')
      assert.ok(f.returnToCamp())
      const w = new StorySession(camp)
      assert.ok(w.travelNorthwest())
      for (const a of exploreOldFerry(w.run).actions) assert.ok(w.dispatch(a))
    }
  } else {
    camp = readyWreck(repo)
    if (id === 'wreck-harbor') camp.acceptWreckRumor()
    const w = new StorySession(camp)
    if (id === 'wreck-harbor') {
      for (const a of exploreOldFerry(w.run, 76).actions) assert.ok(w.dispatch(a))
      assert.ok(w.travelNorthwest())
      for (const a of exploreOldFerry(w.run, 118).actions) assert.ok(w.dispatch(a))
    } else {
      assert.ok(w.travelNorthwest())
      assert.ok(w.dispatch({ type: 'visit', index: 45 }))
    }
  }
  const session = new ExpeditionSession(repo.forCampaign(id), new FakeRuntime())
  assert.ok(session.start('explorer', []), id + ' start')
  const capture = () => {
    const floor = session.run.floor
    const ss = new ExpeditionSession(
      new VariantRepository(storage).forCampaign(id),
      new FakeRuntime(),
    )
    assert.equal(ss.run.floor, floor)
    fixtures.push({ id, floor, phase: ss.run.phase, save: storage.getItem(repositoryKey) })
  }

  const play = (actions) => {
    for (const a of actions) {
      let floor = session.run.floor
      assert.ok(session.dispatch(a), id + JSON.stringify(a))
      if (session.run.floor !== floor) capture()
      if (session.run.phase === 'won') break
    }
  }
  capture()
  if (id === 'tower-galleries' || id === 'tower-relay') play(towerPlan(session.run))
  if (id === 'quarry-rescue') play(solveRescue())
  if (id === 'ridge-observatory') play(solveObservatory().actions)
  if (id === 'old-waterway') play(solveWaterway().actions)
  if (id === 'tower-control' || id === 'northwest-bastion') play(solveFinale(id).actions)
  if (id === 'reed-channels') play(solveFerry().actions)
  if (['wreck-harbor', 'broken-causeway', 'pressure-cove'].includes(id))
    for (let i = 1; i <= floors; i++) {
      play(
        id === 'broken-causeway'
          ? solveCauseway(session.run).actions
          : id === 'wreck-harbor'
            ? i === 5
              ? solveKeelcrab(session.run)
              : solveConvoy(session.run)
            : solvePressureFloor(i).actions,
      )
      if (session.run.phase === 'reward')
        play([
          session.run.offers[0]
            ? { type: 'relic', relic: session.run.offers[0] }
            : { type: 'descend' },
        ])
    }
  assert.equal(session.run.phase, 'won', id)
  assert.equal(fixtures.filter((x) => x.id === id).length, floors, id)
  console.log(id, floors, session.run.phase)
}
assert.equal(
  fixtures.length,
  CAMPAIGN_STAGES.reduce((n, s) => n + s.floors, 0),
)

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright')
mkdirSync('.native/field-screens', { recursive: true })
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
const root = process.env.GAME_URL ?? 'http://127.0.0.1:5173/minefarer/'
const key = (root.includes('/dev/') ? 'minefarer.dev:' : '') + 'minefarer.adventure.v1'
const failures = []
try {
  const page = await browser.newPage({
    viewport: { width: 1360, height: 860 },
    reducedMotion: 'reduce',
  })
  page.setDefaultTimeout(12000)
  page.on('pageerror', (e) => {
    failures.push('pageerror ' + e.message)
    console.log('exception', e.message)
  })
  for (const [i, f] of fixtures.entries()) {
    const width = [390, 1440, 820, 1180][i % 4],
      height = [844, 900, 680, 760][i % 4]
    const lang = ['zh', 'en', 'ja'][i % 3]
    await page.setViewportSize({ width, height })
    // Let the old session persist before installing the next fixture.
    await page.goto(root)
    await page.evaluate(({ key, data }) => localStorage.setItem(key, data), { key, data: f.save })
    try {
      await page.goto(root + '?page=campaign&stage=' + f.id + '&lang=' + lang)
      const board = page.locator('.dungeon-field .field-surface canvas').first()
      await board.waitFor()
      await page.waitForTimeout(230)
      for (let j = 0; j < 28; j++) {
        const c = page
          .locator(
            'dialog[open] [data-signal-next],dialog[open] [data-battle-skip],dialog[open] [data-scene="skip"],dialog[open] [data-story-action="dialogue"]',
          )
          .last()
        if (!(await c.isVisible())) break
        await c.click({ timeout: 2700 })
        await page.waitForTimeout(46)
      }
      await page.waitForTimeout(260)
      const status = await board.evaluate((el) => {
        const r = el.getBoundingClientRect()
        const frame = el.closest('.dungeon-field').getBoundingClientRect()
        return {
          width: Math.round(r.width),
          height: Math.round(r.height),
          overflow: document.documentElement.scrollWidth > innerWidth + 1,
          inside: r.x >= frame.x - 1 && r.right <= frame.right + 1 && r.height <= frame.height + 1,
          heading: el.closest('.dungeon-field').querySelector('h2')?.textContent?.trim(),
        }
      })
      await page.screenshot({ path: '.native/field-screens/' + f.id + '-' + f.floor + '.png' })
      console.log(f.id, f.floor, lang, width, JSON.stringify(status))
      if (
        !status.heading?.endsWith(String(f.floor)) ||
        status.width < 240 ||
        status.height < 175 ||
        status.overflow ||
        !status.inside
      )
        failures.push([f.id, f.floor, status])
    } catch (e) {
      failures.push([f.id, f.floor, e.message.slice(0, 180)])
      console.log(failures.at(-1))
    }
  }
  assert.deepEqual(failures, [])
  console.log(
    'Verified',
    fixtures.length,
    'floor journals, visible floor numbers and WebGL board bounds',
  )
} finally {
  await browser.close()
}
