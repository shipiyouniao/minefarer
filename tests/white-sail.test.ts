import assert from 'node:assert/strict'
import test from 'node:test'
import { FakeRuntime, MemoryStorage } from './helpers.js'
import { readyWreck } from './wreck-helpers.js'
import { solveWheel } from './mill-helpers.js'
import { defeatTide } from './tide-helpers.js'
import { StorySession } from '../src/application/story-session.js'
import { ExpeditionSession } from '../src/application/expedition-session.js'
import { VariantRepository } from '../src/persistence/variant-repository.js'
import { campaignProgress, updateCampaign } from '../src/game/campaign-catalog.js'
import { riverFinale } from '../src/game/white-sail.js'
import { recordStoryFacts } from '../src/game/story-quests.js'
import { createStoryRun } from '../src/game/story.js'
import { checkpointStory } from '../src/game/story-checkpoint.js'
import { ferryStops } from '../src/game/old-ferry.js'
import { MILL_FLOORS } from '../src/game/waterwheel.js'
import { recollectionBossDefeated } from '../src/game/recollection.js'
import type { Expedition } from '../src/types/variants.js'

test('six gate pins and two rising tides can be solved without a purchased item or reading a hidden mine', () => {
  const repo = new VariantRepository(new MemoryStorage())
  const camp = readyWreck(repo)
  const original = repo.expedition()!
  let stages = original.campaign
  for (const id of ['broken-causeway', 'borrowed-lane'] as const)
    stages = updateCampaign(stages, {
      ...campaignProgress(stages, id),
      cleared: true,
      scenes: id === 'broken-causeway' ? ['causeway-end'] : [],
    })
  repo.saveExpedition({ ...original, campaign: stages! })
  camp.saveStory(
    recordStoryFacts(
      { ...camp.story, world: checkpointStory({ ...createStoryRun(13), player: 50 }) },
      ['causeway-cleared', 'lane-cleared'],
    ),
  )
  let world = new StorySession(camp)
  assert.equal(world.run?.board.scene.id, 'upstream-steps')
  const session = (id: 'waterwheel' | 'white-sail') =>
    new ExpeditionSession(repo.forCampaign(id), new FakeRuntime())
  assert.ok(!session('waterwheel').start('explorer', []))
  camp.completeStageScene('borrowed-lane', 'lane-end')
  const before = camp.camp.supplies
  for (const id of ['waterwheel', 'white-sail'] as const) {
    let play = session(id)
    assert.ok(play.start('explorer', []))
    const abandon = session(id)
    assert.ok(abandon.dispatch({ type: 'retreat' }))
    assert.ok(!camp.stageProgress(id).cleared)
    assert.equal(camp.camp.supplies, id === 'waterwheel' ? before : before + 320)
    play = session(id)
    assert.ok(play.start('explorer', []))
    let breaks = 0,
      pins = 0
    while (play.run?.phase !== 'won') {
      const run: Expedition = play.run!
      const scene = riverFinale(run, play.stageProgress)!
      assert.ok(scene)
      play.completeCampaignScene(scene)
      const moves = id === 'waterwheel' ? solveWheel(run) : defeatTide(run)
      if (run.power) {
        const { width, height } = run.game.config
        assert.equal(MILL_FLOORS[run.floor - 1]!.rows.length, height)
        assert.ok(MILL_FLOORS[run.floor - 1]!.rows.every((r) => r.length === width))
        const fixed = new Set([
          ...run.walls,
          run.entrance,
          run.exit,
          ...run.power.junctions.map((x) => x.index),
          ...run.power.receivers.map((x) => x.index),
        ])
        const moving = run.current!.lanes.flatMap((x) => x.cells)
        assert.equal(new Set(moving).size, moving.length)
        assert.ok(moving.length > (width * height - fixed.size) * 0.7)
        assert.ok(moving.every((i) => !fixed.has(i)))
      }
      for (const a of moves) {
        const old: Expedition = play.run!
        assert.ok(play.dispatch(a), JSON.stringify(a))
        const now: Expedition = play.run!
        if (
          a.type === 'interact' &&
          now.power?.receivers.some((p) => p.index === a.index && p.recorded)
        )
          pins++
        const wave =
          old.encounter?.kind === 'tide' &&
          now.encounter?.kind === 'tide' &&
          now.encounter.exposed &&
          !old.encounter.exposed
        if (wave) breaks++
        if (wave || a.type === 'interact') {
          play = session(id)
          assert.deepEqual(play.run, now)
          assert.equal(riverFinale(play.run, play.stageProgress), null)
        }
      }
      if (play.run!.phase === 'reward')
        assert.ok(play.dispatch({ type: 'relic', relic: play.run!.offers[0]! }))
    }
    assert.equal(id === 'waterwheel' ? pins : breaks, id === 'waterwheel' ? 6 : 2)
    assert.ok(play.returnToCamp())
    const end = riverFinale(null, camp.stageProgress(id))!
    assert.equal(end, id === 'waterwheel' ? 'wheel-flood' : 'sail-release')
    world = new StorySession(camp)
    if (id === 'waterwheel') {
      assert.ok(world.dispatch({ type: 'visit', index: 102 }))
      assert.ok(!session('white-sail').start('explorer', []))
    }
    camp.completeStageScene(id, end)
    assert.equal(riverFinale(null, camp.stageProgress(id)), null)
    assert.ok(!session(id).start('explorer', []))
  }
  assert.equal(camp.camp.supplies, before + 800)
  assert.ok(recollectionBossDefeated(repo.expedition()!, 'tide'))
  assert.ok(camp.camp.milestones?.bossKinds.includes('tide'))
  assert.ok(!world.leaveValley(undefined))
})

for (const keel of ['school', 'ferry', 'both', 'stitched', 'delivered'] as const)
  test('the goose cart preserves the fate of the old ferry: ' + keel, () => {
    const repo = new VariantRepository(new MemoryStorage())
    const camp = readyWreck(repo)
    const old = repo.expedition()!
    repo.saveExpedition({
      ...old,
      campaign: updateCampaign(old.campaign, {
        ...campaignProgress(old.campaign, 'white-sail'),
        cleared: true,
        scenes: ['sail-release'],
      }),
    })
    camp.saveStory(
      recordStoryFacts({ ...camp.story, hero: { ...camp.story.hero!, keel } }, [
        'wreck-silenced',
        'tide-relieved',
      ]),
    )
    const world = new StorySession(camp)
    assert.ok(world.fastTravelCamp('reed-camp'))
    assert.ok(world.moveCamp(71))
    assert.ok(!world.leaveValley(undefined))
    assert.ok(world.leaveValley(keel))
    assert.ok(!world.leaveValley(keel))
    const restored = repo.expedition()!.story!
    assert.ok(restored.completed.includes('goose-cart'))
    assert.equal(restored.facts?.includes('ferry-sold'), keel === 'both')
    assert.deepEqual(
      ferryStops(restored),
      keel === 'ferry' ? ['post'] : keel === 'school' ? ['loft'] : [],
    )
  })
