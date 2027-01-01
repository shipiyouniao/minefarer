import { wreckLines } from '../src/ui/wreck-copy.js'
import { message } from '../src/i18n.js'
import assert from 'node:assert/strict'
import test from 'node:test'
import { StorySession } from '../src/application/story-session.js'
import { CampSession } from '../src/application/camp-session.js'
import { ExpeditionSession } from '../src/application/expedition-session.js'
import { VariantRepository } from '../src/persistence/variant-repository.js'
import { AdventureStorage } from '../src/platform/adventure-storage.js'
import { character } from '../src/game/adventurer.js'
import { CAMPAIGN_STAGES } from '../src/game/campaign-catalog.js'
import { readyForValley } from '../src/game/northwest-world.js'
import { buildStoryBoard } from '../src/game/story.js'
import { CAMP_SCENE } from '../src/game/story-content.js'
import {
  recollectionUnlocks,
  RECOLLECTION_FLOORS,
  RECOLLECTION_BOSSES,
} from '../src/game/recollection.js'
import { solveRescue } from './rail-helpers.js'
import { Trail } from '../src/game/trail.js'
import { Ecology } from '../src/game/ecology.js'
import { Skirmish } from '../src/game/wildlife.js'
import { index, layout } from '../src/game/wild-country.js'
import { Countryside, steps } from '../src/game/countryside.js'
import type { CampaignStageId, CampaignSceneId } from '../src/types/campaign.js'
import type { Expedition, ExpeditionAction } from '../src/types/variants.js'
import { solveObservatory } from './observatory-helpers.js'
import { solveWaterway } from './waterway-helpers.js'
import { solveFinale } from './finale-helpers.js'
import { solveFerry } from './ferry-helpers.js'
import { solvePressureFloor } from './pressure-helpers.js'
import { claimMilestone } from '../src/game/milestones.js'
import { solveWheel } from './mill-helpers.js'
import { defeatTide } from './tide-helpers.js'
import { ferryStops } from '../src/game/old-ferry.js'
import { solveLane } from './lane-helpers.js'
import { solveCauseway } from './causeway-helpers.js'
import { exploreOldFerry } from './old-ferry-helpers.js'
import { solveConvoy } from './convoy-helpers.js'
import { solveKeelcrab } from './keelcrab-helpers.js'
import { MemoryStorage, FakeRuntime } from './helpers.js'
import { solveFloor, towerPlan, defeatWild } from './journey-helpers.js'

test('one fresh slot reaches both chapters and the wreck without farming or granting story facts', () => {
  const disk = new AdventureStorage(new MemoryStorage(), 30)
  const repo = new VariantRepository(disk)
  const camp = new CampSession(repo)
  let s = new StorySession(camp)
  const reload = () => {
    s = new StorySession(new CampSession(new VariantRepository(disk)))
  }
  const visit = (i: number) => {
    if (s.run!.player !== i)
      assert.ok(s.dispatch({ type: 'visit', index: i }), s.run!.board.scene.id + ' at ' + i)
  }
  const go = () => assert.ok(s.travelWorld(), s.run?.board.scene.id + ' at ' + s.run?.player)
  const walk = () =>
    solveFloor(
      s.run!,
      (a) => {
        if (s.run!.floor === 1 && a.type === 'visit' && a.index === s.run!.board.treasure) return
        s.dispatch(a)
      },
      () => s.run!,
    )
  const stage = (
    id: CampaignStageId,
    plan: (run: Expedition) => readonly ExpeditionAction[],
    end: CampaignSceneId,
  ) => {
    const e = new ExpeditionSession(repo.forCampaign(id), new FakeRuntime())
    assert.ok(e.start('explorer', []), id + ' entrance')
    for (let n = 0; n < 5 && e.run!.phase !== 'won'; n++) {
      for (const a of plan(e.run!)) assert.ok(e.dispatch(a), id + ' ' + JSON.stringify(a))
      if (e.run!.phase === 'reward') {
        const relic = e.run!.offers[0]
        assert.ok(e.dispatch(relic ? { type: 'relic', relic } : { type: 'descend' }))
      }
    }
    assert.equal(e.run?.phase, 'won', id)
    e.completeCampaignScene(end)
    assert.ok(e.returnToCamp())
    reload()
    assert.ok(camp.stageProgress(id).cleared, id)
  }

  for (const event of ['wake', 'trail', 'approach'] as const) {
    s.completeDialogue(event)
    walk()
    if (event === 'trail') assert.ok(!s.run!.collected)
    assert.ok(s.dispatch({ type: 'continue' }))
    reload()
  }
  s.completeDialogue('arrival')
  s.moveCamp(51)
  s.meetGuide()
  assert.equal(character(camp.story).attack, 0)
  s.completeDialogue('guide')
  assert.deepEqual(camp.story.hero!.worn, ['paring'])
  assert.ok(character(camp.story).attack > 0)
  s.completeDialogue('road')
  s.moveCamp(13)
  assert.ok(s.enterNorthRoad())
  s.completeDialogue('north-road-start')
  walk()
  s.completeDialogue('north-road-found')
  visit(s.run!.board.entrance)
  go()
  s.moveCamp(51)
  s.completeDialogue('north-road-report')
  s.moveCamp(13)
  assert.ok(s.enterNorthRoad())
  visit(75)
  s.completeDialogue('quarry-lead')
  go()
  for (const n of [4, 5, 6]) {
    assert.equal(s.run!.floor, n)
    walk()
    if (n === 6) s.completeDialogue('spindle-found')
    go()
  }
  visit(s.run!.board.exit)
  go()
  s.completeDialogue('lift-repaired')
  go()
  visit(s.run!.board.exit)
  s.completeDialogue('tower-arrival')
  stage('tower-galleries', towerPlan, 'tower-response')
  stage('tower-relay', towerPlan, 'rescued')
  assert.ok(s.fastTravelCamp('camp'))
  camp.acceptRidgeRoute()
  s.moveCamp(13)
  assert.ok(s.enterNorthRoad())
  visit(86)
  stage('ridge-observatory', () => solveObservatory().actions, 'ridge-found')
  visit(81)
  stage('old-waterway', () => solveWaterway().actions, 'waterway-found')
  visit(s.run!.board.exit)
  go()
  visit(34)
  stage('tower-control', () => solveFinale('tower-control').actions, 'control-restored')
  visit(s.run!.board.entrance)
  go()
  visit(12)
  go()
  for (const i of [76, 66, 14]) visit(i)
  go()
  visit(16)
  stage('northwest-bastion', () => solveFinale('northwest-bastion').actions, 'pass-open')
  assert.equal(character(camp.story).xp, 845)
  assert.ok(!s.travelNorthwest() && !s.fastTravelCamp('reed-camp'))
  assert.equal(camp.story.hero!.letter, undefined)
  // A single weak animal is worth zero combat XP at this point. The species alone must suffice.
  assert.ok(s.fastTravelCamp('camp'))
  assert.ok(s.moveCamp(buildStoryBoard(CAMP_SCENE).exit))
  assert.ok(s.leaveCamp())
  visit(s.run!.board.entrance)
  assert.ok(s.dispatch({ type: 'return' }))
  assert.equal(s.run!.board.scene.id, 'trail')
  const land = new Countryside()
  const area = new Ecology(land)
  const [x, z] = layout.trail
  area.enter(new Set(['trail']), index(x, z), () => true)
  const animal = area.members.find((d) => d.id === 1)!
  // Isolate the herd member so the nearby fox cannot join and grant a second entry.
  const pop = new Ecology(land)
  pop.members.push(animal)
  const trail = new Trail(land)
  trail.position = steps(animal.position).find(
    (i) => trail.safe(i) && !land.cells[i]?.plot && !land.caches.has(i) && !land.cells[i]?.bridge,
  )!
  const battle = new Skirmish(
    { animal, route: [animal.position] },
    character(camp.story),
    trail,
    () => true,
    pop,
  )
  s.saveTrail(trail.checkpoint())
  defeatWild(battle, animal)
  assert.ok(s.settleFight(battle))
  assert.ok(!s.settleFight(battle))
  reload()
  assert.equal(camp.story.hero!.combatXP, 0)
  assert.equal(character(camp.story).xp, 885)
  assert.ok(readyForValley(camp.story))
  assert.ok(s.fastTravelCamp('reed-camp'))
  assert.ok(s.completeRegionalScene('reed-arrival'))
  assert.ok(s.moveCamp(49))
  assert.ok(s.completeRegionalScene('recollection-light'))
  assert.ok(!recollectionUnlocks(repo.expedition()!).bosses.includes('keelcrab'))
  assert.ok(s.completeRegionalScene('ferry-lead'))
  assert.ok(s.moveCamp(50))
  stage('reed-channels', () => solveFerry().actions, 'ferry-end')
  go()
  const shore = (target: number) => {
    for (const a of exploreOldFerry(s.run!, target).actions) assert.ok(s.dispatch(a))
  }
  shore(85)
  stage('pressure-cove', (r) => solvePressureFloor(r.floor)!.actions, 'pressure-end')
  camp.acceptWreckRumor()
  go()
  visit(45)
  stage('broken-causeway', (r) => solveCauseway(r)!.actions, 'causeway-end')
  go()
  assert.equal(s.run?.board.scene.id, 'upstream-steps')
  visit(24)
  stage('borrowed-lane', (r) => solveLane(r), 'lane-end')
  assert.ok(camp.story.completed.includes('free-skiffs'))
  assert.ok(camp.story.accepted?.includes('raise-chain'))
  assert.ok(
    !new ExpeditionSession(repo.forCampaign('white-sail'), new FakeRuntime()).start('explorer', []),
  )
  visit(50)
  stage('waterwheel', solveWheel, 'wheel-flood')
  assert.ok(camp.story.accepted?.includes('still-tide'))
  visit(102)
  stage('white-sail', defeatTide, 'sail-release')
  assert.ok(camp.story.completed.includes('still-tide'))
  assert.ok(camp.story.accepted?.includes('goose-cart'))
  assert.ok(camp.camp.milestones?.bossKinds.includes('tide'))
  const credited = claimMilestone(camp.camp, 'relieve-tide')
  assert.equal(credited.supplies, camp.camp.supplies + 100)
  assert.equal(claimMilestone(credited, 'relieve-tide'), credited)
  assert.ok(!s.leaveValley(undefined))
  const after = s.run!.player
  assert.ok(s.fastTravelCamp('reed-camp'))
  assert.ok(!s.leaveValley(undefined))
  assert.ok(s.moveCamp(71))
  assert.ok(s.leaveValley(undefined))
  assert.ok(!s.leaveValley(undefined))
  reload()
  assert.ok(camp.story.completed.includes('goose-cart'))
  assert.ok(camp.story.facts?.includes('chapter-two-cleared'))
  assert.ok(camp.story.facts?.includes('ferry-sold'))
  assert.ok(s.moveCamp(50))
  go()
  shore(85)
  go()
  visit(45)
  go()
  visit(after)
  visit(66)
  go()
  visit(79)
  go()
  shore(76)
  go()
  shore(118)
  stage('wreck-harbor', (r) => (r.floor === 5 ? solveKeelcrab(r) : solveConvoy(r))!, 'wreck-end')
  assert.ok(camp.story.facts!.includes('wreck-silenced'))
  const wreck = new ExpeditionSession(repo.forCampaign('wreck-harbor'), new FakeRuntime())
  assert.ok(wreck.ferrySold)
  for (const lang of ['zh', 'en', 'ja'] as const) {
    const rescued = wreckLines(lang, 'wreck-end', wreck.ferrySold)
    assert.equal(rescued.at(-1)?.text, message(lang, 'sail.late-bell'))
    assert.ok(!rescued.some((line) => line.text === message(lang, 'convoy.ending')))
    assert.equal(wreckLines(lang, 'wreck-end', false).at(-1)?.text, message(lang, 'field.boatNews'))
  }
  assert.ok(camp.story.facts!.includes('causeway-cleared'))
  assert.equal(camp.story.hero!.letter, 'late')
  assert.equal(camp.story.hero!.keel, undefined)
  assert.deepEqual(ferryStops(camp.story), [])
  assert.ok(camp.camp.storyEquipment?.includes('pilot-bell'))
  const memory = recollectionUnlocks(repo.expedition()!)
  assert.deepEqual(memory.floors, RECOLLECTION_FLOORS)
  assert.deepEqual(memory.bosses, RECOLLECTION_BOSSES)
  // The letter is already settled, yet a late return to the mine must retain the playable rescue.
  assert.ok(s.fastTravelCamp('camp'))
  assert.ok(s.moveCamp(13))
  assert.ok(s.enterNorthRoad())
  visit(75)
  go()
  visit(25)
  stage('quarry-rescue', () => solveRescue(), 'rail-home')
  assert.ok(camp.story.facts!.includes('toma-rescued'))
  assert.equal(camp.story.hero!.letter, 'late')
  const restored = new CampSession(new VariantRepository(disk))
  for (const { id } of CAMPAIGN_STAGES) assert.ok(restored.stageProgress(id).cleared, id)
  assert.equal(new VariantRepository(disk.at(1)).expedition(), null)
})
