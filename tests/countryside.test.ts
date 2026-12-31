import test from 'node:test'
import assert from 'node:assert/strict'
import { Countryside, globalCell, steps, hike, inDistrict } from '../src/game/countryside.js'
import { StorySession } from '../src/application/story-session.js'
import { CampSession } from '../src/application/camp-session.js'
import { MemoryStorage } from './helpers.js'
import { VariantRepository } from '../src/persistence/variant-repository.js'
import { Trail, directions, canCross } from '../src/game/trail.js'
import { STORY_ATLAS_SCENES } from '../src/game/story-atlas.js'
import {
  createStoryRun,
  revealBorder,
  actStory,
  buildStoryBoard,
  storyChord,
} from '../src/game/story.js'
import { decodeTrail } from '../src/persistence/trail-decoder.js'
import { JsonObjectReader, parseJson } from '../src/persistence/json-reader.js'
import type { StoryProgress } from '../src/types/story.js'
import { index, width } from '../src/game/wild-country.js'

const land = new Countryside()
const start: StoryProgress = {
  arrived: false,
  completed: [],
  claimed: [],
  campPosition: 31,
  journal: null,
}
test('every cross-region path travels through adjacent open terrain and joins actual story gates', () => {
  assert.equal(land.passages.length, 33)
  for (const r of land.passages) {
    const a = STORY_ATLAS_SCENES.find((s) => s.id === r.from)!
    const b = STORY_ATLAS_SCENES.find((s) => s.id === r.to)!
    assert.equal(r.path[0], globalCell(a, r.start))
    assert.equal(r.path.at(-1), globalCell(b, r.end))
    for (const [j, i] of r.path.entries()) {
      assert.ok(land.cells[i], r.from + ' ' + i)
      assert.ok(!land.covered.has(i) && !land.mines.has(i))
      if (j > 0) assert.ok(steps(r.path[j - 1]!).includes(i))
    }
  }
  for (const scene of STORY_ATLAS_SCENES) {
    const board = buildStoryBoard(scene)
    for (const [n, c] of board.game.cells.entries()) {
      if (board.walls.includes(n)) continue
      assert.equal(land.nearby.get(globalCell(scene, n)) ?? 0, c.adjacent, scene.id + ' ' + n)
    }
  }
})
test('destination selection honors the guide, lift, river crossings and the one-way winch', () => {
  assert.deepEqual(directions(land, 'camp', 'north-road', start), [])
  const p: StoryProgress = { ...start, mapOwned: true, completed: ['meet-guide'] }
  assert.equal(directions(land, 'camp', 'north-road', p).length, 1)
  assert.equal(directions(land, 'north-road', 'tower-landing', p).length, 0)
  assert.equal(directions(land, 'north-road', 'quarry-machine', p).length, 0)
  const road = land.passages.find((r) => r.oneWay)!
  assert.equal(canCross(road, p), false)
  assert.equal(directions(land, 'reed-camp', 'upstream-steps', p).length, 0)
  const river: StoryProgress = {
    ...p,
    facts: ['ferry-channel-cleared', 'pressure-cove-cleared', 'causeway-cleared'],
  }
  assert.equal(directions(land, 'reed-camp', 'upstream-steps', river).length, 3)
  assert.equal(directions(land, 'upstream-steps', 'reed-camp', river).length, 3)
})
test('outdoor mine progress and paid rewards round-trip without serializing terrain', () => {
  const t = new Trail(land)
  const quarry = land.sites[2]!
  for (const i of quarry.claims) if (land.mines.has(i)) t.apply(t.plan(quarry.reward, i, true)!)
  assert.ok(t.solved(quarry))
  assert.equal(t.apply(t.plan(quarry.reward, quarry.reward, false)!), 45)
  const raw = JSON.stringify(t.checkpoint())
  const saved = decodeTrail(JsonObjectReader.from(parseJson(raw)))!
  assert.ok(saved)
  const resumed = new Trail(land, saved)
  assert.ok(resumed.solved(quarry))
  assert.equal(resumed.apply(resumed.plan(quarry.reward, quarry.reward, false)!), 0)
  assert.ok(raw.length < 400)
  assert.equal(
    decodeTrail(JsonObjectReader.from(parseJson(raw.replace('"health":3', '"health":-1')))),
    null,
  )
  const lights = land.sites[0]!
  t.position = lights.center
  for (const j of [0, 1, 2, 3]) {
    const lamp = lights.stations[j]!
    const a =
      t.plan(t.position ?? lights.center, lamp, false) ?? t.plan(lights.center, lamp, false)!
    t.apply(a)
  }
  assert.ok(t.solved(lights))
  const ferry = land.sites[1]!
  for (const sign of [1, -1]) {
    for (const n of [4, 3, 2]) {
      const at = index(64, 37 + sign * n)
      const action = t.plan(index(64, 37 + sign * (n + 1)), at, false)
      assert.ok(action)
      t.apply(action)
    }
  }
  assert.ok(t.solved(ferry))
  assert.ok(ferry.deck.every((i) => t.safe(i)))
  assert.ok(new Trail(land, t.checkpoint()).safe(ferry.center))
})

test('all district approaches join the authored edge and discoveries pay only once', () => {
  const t = new Trail(land)
  const safe = (n: number) => t.safe(n)
  for (const road of land.passages) {
    const near = road.path.filter((i) => !land.cells[i]?.place)
    const entries = STORY_ATLAS_SCENES.filter(
      (s) => s.id !== road.from && near.some((i) => inDistrict(i, s.id, land.cells[i]?.plot?.city)),
    )
    assert.deepEqual(
      entries.map((s) => s.id),
      [road.to],
      road.from + ' to ' + road.to,
    )
    const board = buildStoryBoard(STORY_ATLAS_SCENES.find((s) => s.id === road.to)!)
    assert.equal(board.game.cells[road.end]?.visibility, 'revealed', road.to)
    assert.ok(!board.walls.includes(road.end))
    assert.ok(
      road.path.filter((n) => !land.cells[n]?.place).every(safe),
      road.from + ' to ' + road.to,
    )
  }
  assert.equal(
    new Set([...land.caches.values()].map((s) => s.area)).size,
    STORY_ATLAS_SCENES.length,
  )
  assert.ok(land.detours.size >= 200)
  for (const [target, s] of land.caches) {
    assert.equal(land.cells[index(s.x, s.z)], undefined, s.kind)
    const approach = land.passages
      .filter((p) => p.from === s.area)
      .flatMap((p) => p.path)
      .filter(safe)
      .find((n) => hike(n, target, safe))
    assert.ok(approach, s.kind)
    const action = t.plan(approach, target, false, safe)!
    assert.equal(t.apply(action), 20, s.kind)
  }
  const restored = new Trail(
    land,
    decodeTrail(JsonObjectReader.from(parseJson(JSON.stringify(t.checkpoint()))))!,
  )
  for (const goal of land.caches.keys())
    assert.equal(restored.apply(restored.plan(goal, goal, false)!), 0)
})

test('on-foot travel checks the lesson, keeps flags across reloads and records direct lift entry', () => {
  const repo = new VariantRepository(new MemoryStorage())
  const camp = new CampSession(repo)
  const session = new StorySession(camp)
  const road = land.passages.find((r) => r.from === 'awakening')!
  const position = road.path.find((i) => !land.cells[i]?.place && inDistrict(i, road.to))!
  const memory = { ...new Trail(land).checkpoint(), position }
  session.completeDialogue('wake')
  assert.equal(session.arriveOnFoot(road, memory), false)
  assert.ok(session.dispatch({ type: 'flag', index: 22 }))
  assert.ok(session.dispatch({ type: 'chord', index: 21 }))
  assert.ok(session.dispatch({ type: 'visit', index: 32 }))
  assert.ok(session.arriveOnFoot(road, memory))
  assert.ok(session.dispatch({ type: 'flag', index: 12 }))
  const restored = new StorySession(new CampSession(repo))
  assert.equal(restored.camp.story.trail?.position, position)
  assert.equal(restored.run?.board.game.cells[12]?.visibility, 'flagged')
  assert.ok(restored.standOnGround(road.end))
  assert.equal(restored.camp.story.trail?.position, null)

  // Walk around the flagged top row of the trail, then quick-open from its east bank.
  const east = globalCell(restored.run!.board.scene, 13)
  const outside = east - width
  restored.saveTrail({ ...restored.camp.story.trail!, position: outside })
  assert.ok(restored.standOnGround(13, [outside, east]))
  assert.ok(restored.dispatch({ type: 'chord', index: 13 }))
  assert.equal(restored.run!.board.game.cells[22]?.visibility, 'revealed')
  assert.equal(restored.run!.board.game.cells[12]?.visibility, 'flagged')
  assert.equal(restored.run!.health, 3)

  const north = land.passages.find((r) => r.from === 'camp' && r.to === 'north-road')!
  const lift = land.passages.find((r) => r.from === 'north-road' && r.to === 'tower-landing')!
  const campSession = new CampSession(new VariantRepository(new MemoryStorage()))
  campSession.saveStory({
    ...start,
    arrived: true,
    completed: ['reach-camp', 'meet-guide'],
    mapOwned: true,
  })
  const survey = new StorySession(campSession)
  assert.ok(survey.arriveOnFoot(north, { ...memory, position: north.path.at(-2)! }))
  survey.completeDialogue('north-road-start')
  survey.saveTrail({ ...memory, position: lift.path[1]! })
  assert.ok(survey.standOnGround(lift.start))
  assert.ok(campSession.story.facts?.includes('lift-discovered'))
  assert.equal(survey.arriveOnFoot(lift, { ...memory, position: lift.path.at(-2)! }), false)
})

test('a blank beside the footpath quick-opens its covered neighbors from a different tile', () => {
  const trail = new Trail(land)
  const center = index(73, 120)
  const start = index(76, 121)
  trail.position = start
  const action = trail.plan(start, center, true)!
  assert.equal(action.action, 'chord')
  assert.ok(action.path.length > 1)
  assert.equal(trail.position, start)
  assert.ok(!land.nearby.has(center))
  trail.apply(action)
  assert.equal(trail.position, center)
  assert.ok(trail.revealed.has(index(72, 119)))
  assert.equal(trail.health, 3)
})

test('an outdoor blank can open an adjacent story edge without moving the stored player', () => {
  const area = STORY_ATLAS_SCENES.find((s) => s.id === 'old-ferry')!
  const n = 7124
  const near = land.around(n).flatMap((i) => {
    const t = land.cells[i]
    return t?.place === area.id && t.local !== undefined ? [t.local] : []
  })
  const at = area.id
  for (let j = 0; j < 14; j++) {
    const run = createStoryRun(j)
    if (run.board.scene.id !== at) continue
    assert.equal(land.nearby.get(n), undefined)
    const after = revealBorder(run, near)
    assert.equal(after.player, run.player)
    assert.equal(after.board.game.cells[97]?.visibility, 'revealed')
    assert.equal(after.collected, false)
    return
  }
  assert.fail('missing shore')
})
test('a zero clue in an authored district supports the same shortcut as an outdoor blank', () => {
  const run = createStoryRun(1)
  assert.equal(run.board.game.cells[49]?.adjacent, 0)
  const opened = actStory(run, { type: 'chord', index: 49 })
  assert.equal(opened.board.game.cells[30]?.visibility, 'revealed')
  assert.equal(opened.player, 49)
  assert.equal(opened.health, 3)
})

test('a one with two unmarked neighbors explains the blocked action without revealing a mine', () => {
  const run = createStoryRun()
  assert.deepEqual(storyChord(run.board, 21).issue, { clue: 1, flags: 0, hidden: 2 })
  assert.equal(actStory(run, { type: 'chord', index: 21 }), run)
  for (const index of [22, 31]) {
    const marked = actStory(run, { type: 'flag', index })
    assert.equal(storyChord(marked.board, 21).issue, null)
    const opened = actStory(marked, { type: 'chord', index: 21 })
    assert.equal(opened.health, index === 22 ? 3 : 2)
  }
  const trail = new Trail(land)
  const tile = land.cells.find(
    (t) =>
      t &&
      trail.safe(t.i) &&
      land.nearby.get(t.i) === 1 &&
      land.around(t.i).filter((i) => land.covered.has(i)).length === 2,
  )!
  assert.deepEqual(trail.quickOpenIssue(tile.i), { clue: 1, flags: 0, hidden: 2 })
  assert.equal(trail.plan(tile.i, tile.i, true), null)
  assert.equal(trail.position, null)
})

test('a numbered verge counts the local flags and an incorrect one can still hurt', () => {
  const trail = new Trail(land)
  const outside = land.cells.find(
    (t) =>
      t &&
      !t.place &&
      trail.safe(t.i) &&
      land.nearby.get(t.i) === 1 &&
      land.around(t.i).some((n) => land.cells[n]?.place && land.mines.has(n)),
  )
  assert.ok(outside)
  const n = outside.i
  const unmarked = land.around(n).filter((i) => land.covered.has(i)).length
  assert.equal(trail.quickOpenIssue(n, 2, 0)?.hidden, unmarked + 2)
  assert.equal(trail.plan(n, n, true, undefined, undefined, 1, 0), null)
  const chord = trail.plan(n, n, true, undefined, undefined, 1, 1)
  assert.equal(chord?.action, 'chord')
  const run = createStoryRun(0)
  const mine = run.board.game.cells.findIndex((t) => t.mine && t.visibility === 'hidden')
  assert.ok(mine >= 0)
  const after = revealBorder(run, [mine])
  assert.equal(after.health, run.health - 1)
  assert.ok(after.triggered.includes(mine))
  assert.equal(after.player, run.player)
  assert.equal(revealBorder(after, [mine]), after)
})
