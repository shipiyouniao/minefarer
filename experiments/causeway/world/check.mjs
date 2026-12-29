import assert from 'node:assert/strict'
import * as T from 'three'
import { Overworld, chunk, width, height, size, index } from './land.mjs'
import { frameOnChart, chartPoint } from './chart.mjs'
import { neighbors } from '../../../.native/app/game/engine.js'
import { Stream, visibleChunks } from '../../../rendering/world/stream.mjs'
import { WorldView } from '../../../rendering/world/view.mjs'
import { ATLAS_ROUTES } from '../../../.native/app/game/atlas-catalog.js'
import { STORY_ATLAS_SCENES } from '../../../.native/app/game/story-atlas.js'

const world = new Overworld()
const spawn = world.player
const stop = (id) => world.places.get(id).anchor
const places = [...world.places.values()]
const tile = (id, local) => world.places.get(id).cells.find((t) => t.local === local)
assert.equal(places.length, STORY_ATLAS_SCENES.length)
assert.equal(world.routes.length, ATLAS_ROUTES.length)
assert.equal(
  world.signs.length,
  ATLAS_ROUTES.reduce((n, r) => n + (r.oneWay ? 1 : 2), 0),
)
for (const place of places) {
  for (const other of places) {
    const path = world.path(other.anchor, place.anchor)
    assert.equal(path[0], place.anchor)
    assert.equal(path.at(-1), other.anchor)
    for (const [j, i] of path.entries()) {
      assert.ok(world.safe(i))
      if (j) assert.ok(world.steps(path[j - 1]).includes(i))
    }
  }
}
for (const { from, to, path, oneWay } of world.routes) {
  assert.ok(path.filter((i) => world.steps(i).length >= 3).length > path.length * 0.7)
  assert.equal(world.tiles[path[0]].place, from)
  assert.equal(world.tiles[path.at(-1)].place, to)
  for (let j = 1; j < path.length; j++) {
    assert.ok(world.safe(path[j]))
    assert.ok(world.steps(path[j - 1]).includes(path[j]))
  }
  if (oneWay) {
    const reverse = world.path(from.anchor, to.anchor)
    assert.ok(reverse.length > path.length)
    assert.ok(path.some((i) => world.tiles[i].chute))
    assert.ok(!reverse.some((i) => world.tiles[i].chute))
  }
}

// Cross from chapter two to one, move the camera away, and leave the traveler
// to finish the route. Logical progress is recorded only at each tile arrival.
const scene = new T.Group(),
  stream = new Stream(scene, world)
const camera = new T.PerspectiveCamera(37, 16 / 9, 0.08, 420)
const focus = new T.Vector3()
function visit(p, dist = 17, angle = 0, pitch = 49, aspect = 16 / 9) {
  focus.set(p.x, 0, p.z)
  const a = (pitch * Math.PI) / 180
  camera.aspect = aspect
  camera.position
    .set(Math.sin(angle) * Math.cos(a), Math.sin(a), Math.cos(angle) * Math.cos(a))
    .multiplyScalar(dist)
    .add(focus)
  camera.lookAt(focus)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  stream.update(camera, focus)
  const expected = visibleChunks(camera)
  for (const key of expected) assert.ok(stream.cache.get(key)?.group.visible)
  for (const [key, s] of stream.cache) assert.equal(s.group.visible, expected.has(key))
  assert.equal(stream.built, stream.cache.size)
  assert.equal(scene.children.length, stream.built)
  for (const u of [-1, -0.5, 0, 0.5, 1])
    for (const v of [-1, -0.5, 0, 0.5, 1]) {
      const ray = new T.Raycaster()
      ray.setFromCamera({ x: u, y: v }, camera)
      const hit = ray.ray.intersectPlane(
        new T.Plane(new T.Vector3(0, 1, 0), -0.06),
        new T.Vector3(),
      )
      const x = Math.round(hit.x),
        z = Math.round(hit.z)
      if (x >= 0 && x < width && z >= 0 && z < height) assert.ok(expected.has(chunk(x, z)))
    }
}
const model = Object.assign(Object.create(WorldView.prototype), {
  view: world,
  hero: new T.Object3D(),
  shadow: new T.Object3D(),
  pose() {},
  stream,
  onStep() {},
  follow: false,
  focus,
  changed: new Map(),
  panKeys: new Set(),
  sinking: new T.InstancedMesh(new T.BoxGeometry(1, 0.25, 1), new T.MeshBasicMaterial(), 600),
})
model.sinking.userData.owners = []
visit(world.tiles[spawn])
const first = world.path(stop('camp'))
model.queue(first)
model.animate(20, 0.02)
assert.equal(world.player, spawn)
visit(world.tiles[stop('tower-landing')])
const offscreen = focus.clone()
for (let b = 0; model.motion && b < first.length * 3; b++) model.animate(b * 70, 0.07)
assert.equal(world.player, stop('camp'))
assert.ok(focus.equals(offscreen))
assert.ok(!stream.visible.has(chunk(world.tiles[world.player].x, world.tiles[world.player].z)))

function walkTo(i) {
  const path = world.path(i)
  assert.ok(path)
  for (const n of path.slice(1)) assert.ok(world.arrive(n))
}
walkTo(stop('old-ferry'))
const mine = tile('old-ferry', 30),
  clue = tile('old-ferry', 43),
  safe = tile('old-ferry', 36)
assert.equal(mine.kind, 'closed')
assert.equal(mine.number, 0)
assert.equal(clue.number, 1)
// A player can cancel midway. The approach must not give away what is under a stone.
for (const target of [mine, safe]) {
  walkTo(target.i)
  const from = world.tiles[world.player]
  model.reveal([target.i], () => assert.fail('A cancelled approach cannot reveal a stone'))
  model.animate(0, 0.0825)
  assert.equal(model.hero.position.x, (from.x + target.x) / 2)
  assert.equal(model.hero.position.z, (from.z + target.z) / 2)
  model.motion = null
  assert.equal(world.player, from.i)
  assert.equal(target.kind, 'closed')
  assert.equal(world.health, 3)
}
assert.ok(world.act(mine.i, 'flag'))
walkTo(clue.i)
const targets = world.targets(clue.i)
assert.ok(targets.length)
let reveals = 0
model.reveal(targets, () => reveals++)
assert.equal(reveals, 0)
assert.ok(targets.every((i) => world.tiles[i].kind === 'closed'))
model.animate(0, 0.04)
assert.equal(reveals, 0)
for (let n = 1; model.motion && n < 120; n++) model.animate(n * 70, 0.07)
assert.ok(reveals > 0)
assert.ok(model.changed.size)
const last = Math.max(...model.changed.values())
model.lowerTiles(last)
assert.ok(model.sinking.count)
model.lowerTiles(last + 461)
assert.equal(model.sinking.count, 0)
assert.equal(model.changed.size, 0)
assert.equal(world.health, 3)
assert.equal(mine.kind, 'flag')
assert.equal(world.path(mine.i), null)
walkTo(safe.i)
if (safe.kind === 'closed') assert.ok(world.act(safe.i, 'reveal'))
assert.equal(safe.kind, 'open')
const chest = tile('old-ferry', 23)
if (chest.kind === 'closed') {
  walkTo(chest.i)
  assert.ok(world.act(chest.i, 'reveal'))
}
assert.equal(chest.icon, 'treasure')
assert.equal(world.taken.size, 0)
walkTo(chest.i)
assert.equal(world.taken.size, 1)
assert.equal(chest.icon, null)
visit(chest)
const key = chunk(chest.x, chest.z)
const slot = stream.cache.get(key)
const before = world.player
const visibleNames = () => world.tiles.filter((t) => t.kind === 'flag' || t.icon).map((t) => t.i)
const marks = visibleNames()
let peak = 0
for (let n = 0; n < 3; n++) {
  for (const [j, p] of places.entries()) {
    visit(p, [7, 17, 36][n], j * 0.43, [36, 89.99, 42][n], j % 2 === 0 ? 390 / 844 : 16 / 9)
    peak = Math.max(peak, stream.visible.size)
  }
}
for (const p of places.filter((p) => p.region === 'woodland')) visit(p)
assert.ok(!stream.cache.has(key))
assert.ok(!slot.tiles.includes(chest))
assert.ok(stream.built <= Math.max(16, peak + 9))
assert.ok(stream.reused > stream.built)
assert.ok(stream.built < (width * height) / (size * size))
assert.equal(world.player, before)
assert.deepEqual(visibleNames(), marks)
visit(chest)
assert.ok(stream.cache.get(key).tiles.includes(chest))
assert.equal(chest.icon, null)
assert.equal(mine.kind, 'flag')
assert.equal(safe.kind, 'open')
// The camera, the avatar and board mutation are independent.
model.w = 1440
model.h = 900
model.yaw = 0
model.pitch = 49
model.camera = camera
model.offset = 0
model.focus.set(110, 0, 75)
const frame = frameOnChart(model)
model.panKeys.add('KeyW')
model.panWithKeys(0.05)
assert.ok(model.focus.z < 75)
model.yaw = Math.PI / 2
model.panWithKeys(0.05)
assert.ok(model.focus.x < 110)
assert.deepEqual(frameOnChart(model), frame)
assert.deepEqual(chartPoint(125, 215, [], world), { x: 25, z: 43 })
model.panKeys.clear()
assert.equal(world.player, before)
const [ferry, lights, quarry] = world.sites
const operate = (i) => {
  walkTo(i)
  assert.ok(world.steps(world.player).includes(i))
  const changes = world.operate(i)
  assert.ok(changes.length)
}
const bankA = index(64, 34),
  bankB = index(64, 40)
assert.ok(ferry.deck.every((i) => !world.tiles[i]))
assert.ok(ferry.stations.every((i) => world.path(i) === null))
for (const side of [-1, 1]) {
  for (let distance = 5; distance >= 3; distance--) {
    const i = index(64, 37 + side * distance)
    if (world.safe(i)) continue
    walkTo(i)
    model.reveal([i], () => {})
    assert.equal(world.tiles[i].kind, 'closed')
    model.animate(0, 0.06)
    assert.equal(world.tiles[i].kind, 'closed')
    model.animate(166, 0.11)
    assert.equal(world.player, i)
    assert.ok(world.safe(i))
  }
  if (side > 0) assert.ok(world.path(bankA, bankB).length > 10)
  operate(ferry.stations[side < 0 ? 0 : 1])
}
assert.ok(ferry.done)
assert.equal(world.tiles[ferry.reward].icon, 'treasure')
assert.equal(world.path(bankA, bankB).length, 7)
assert.ok(ferry.deck.every((i) => world.tiles[i].bridge.vertical))
for (const n of [0, 1, 2, 3]) operate(lights.stations[n])
assert.ok(lights.done)
assert.equal(world.tiles[lights.reward].icon, 'treasure')
assert.ok(lights.stations.every((i) => world.tiles[i].lit))
walkTo(quarry.start)
const wrong = [...quarry.claims].find(
  (i) => !world.game.cells[i].mine && world.tiles[i].kind === 'closed',
)
const flag = (i) => assert.ok(world.act(i, world.secondary(i)))
flag(wrong)
for (const i of quarry.claims) if (world.game.cells[i].mine) flag(i)
assert.ok(!quarry.done)
flag(wrong)
assert.equal(world.tiles[wrong].mark, 'note')
assert.ok(quarry.done)
assert.equal(world.tiles[quarry.reward].icon, 'treasure')
for (const site of world.sites) {
  walkTo(site.reward)
  assert.ok(world.taken.has(site.reward))
  assert.equal(world.tiles[site.reward].icon, null)
  assert.deepEqual(world.operate(site.stations[0]), [])
}
const edges = world.tiles.filter(
  (t) =>
    world.safe(t.i) &&
    neighbors(world.game.config, t.i).some(
      (i) => world.tiles[i]?.place !== t.place && world.game.cells[i]?.mine,
    ),
)
assert.ok(edges.length > 0)
for (const t of edges)
  assert.equal(
    t.number,
    neighbors(world.game.config, t.i).filter((i) => world.game.cells[i]?.mine).length,
  )
stream.invalidate([mine])
assert.ok(stream.update(camera, focus))
assert.equal(stream.cache.get(chunk(mine.x, mine.z)).stale, false)
stream.dispose()
assert.equal(scene.children.length, 0)
console.log(
  places.length +
    ' stops, ' +
    world.routes.length +
    ' roads, ' +
    places.length ** 2 +
    ' origin/destination pairs. Peak visible ' +
    peak +
    ', allocated ' +
    stream.built +
    ', recycled ' +
    stream.reused +
    '.',
)
