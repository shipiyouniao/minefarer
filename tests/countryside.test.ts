import test from 'node:test'
import assert from 'node:assert/strict'
import { dens } from '../src/game/wildlife.js'
import { Countryside, globalCell, steps, hike } from '../src/game/countryside.js'
import { Trail, directions, canCross } from '../src/game/trail.js'
import { STORY_ATLAS_SCENES } from '../src/game/story-atlas.js'
import { buildStoryBoard } from '../src/game/story.js'
import { decodeTrail } from '../src/persistence/trail-decoder.js'
import { JsonObjectReader, parseJson } from '../src/persistence/json-reader.js'
import type { StoryProgress } from '../src/types/story.js'
import { index } from '../src/game/wild-country.js'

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
  const safe = (n: number) => t.safe(n) && !dens.some((d) => d.home === n)
  for (const road of land.passages) {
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
