import assert from 'node:assert/strict'
import * as T from 'three'
import { gully, reliefDetail } from '../rendering/world/crags.mjs'
import { Wildlife } from '../rendering/world/wildlife.mjs'
import { Journey } from '../rendering/world/journey.mjs'
import { chunk, width, ladders, shelfHeight } from '../rendering/world/terrain.mjs'
import { terrainHeight } from '../rendering/valley.mjs'

const tiles = Array.from({ length: 9 }, (_, i) => ({ x: i, z: 1, i, kind: 'open' }))
const field = {
  scene: new T.Scene(),
  view: { tiles, world: {} },
  stream: { visible: new Set([chunk(0, 1)]) },
  renderer: { shadowMap: {} },
  panKeys: new Set(),
}
const animals = new Wildlife(field)
const kinds = ['owl', 'heron', 'crab', 'hare', 'stag', 'fox', 'moth', 'ray']
const herd = kinds.map((beast, id) => ({ id, beast, position: id, hp: 4, activity: 'wander' }))
animals.sync(herd)
assert.equal(animals.models.size, 8)
const originals = [...animals.models.values()]
for (const m of originals) {
  m.pulse.visible = true
  m.pulse.scale.setScalar(1.2)
  m.body.rotation.z = 0.8
  m.travel = {}
}
field.stream.visible.clear()
animals.sync(herd)
assert.equal(field.scene.children.length, 0)
assert.equal(animals.models.size, 0)

// The same species on another stretch of the map must receive the new picking IDs.
field.stream.visible.add(chunk(0, 1))
const others = herd.map((a) => ({ ...a, id: a.id + 20 }))
animals.sync(others)
field.scene.updateMatrixWorld()
for (const d of others) {
  const m = animals.models.get(d.id)
  assert.equal(m, originals[d.position])
  assert.equal(m.travel, null)
  assert.equal(m.root.position.x, d.position)
  assert.equal(m.pulse.visible, false)
  assert.equal(m.pulse.scale.x, 1)
  assert.equal(m.body.rotation.z, 0)
  m.body.traverse((part) => {
    if (part.isMesh) assert.equal(part.userData.animal, d.id)
  })
}
const ray = new T.Raycaster(new T.Vector3(0, 0.55, 3), new T.Vector3(0, 0, -1))
assert.equal(animals.pick(ray).cell, 0)

// Keyboard encounters can start away from the camera. Release their models after retreat.
field.view.world.animals = others
field.stream.visible.clear()
animals.sync(others)
animals.show({ animal: others[0], route: [0] })
assert.equal(animals.models.size, 1)
animals.show(null)
assert.equal(animals.models.size, 0)
field.stream.visible.add(chunk(0, 1))
const crowd = herd.map((d) => ({ ...d, beast: 'owl' }))
animals.sync(crowd)
let releases = 0
for (const m of animals.models.values())
  m.pulse.material.addEventListener('dispose', () => releases++)
animals.sync([])
assert.equal(releases, crowd.length - 3)
animals.dispose()
assert.equal(releases, crowd.length)

// The visible ravine must continue under the bridge and expose a real cliff face.
const pieces = []
const collect = (...piece) => pieces.push(piece)
gully(collect, 89 * width + 143, 143, 89)
assert.ok(pieces.some(([, , , y, , , h]) => y + h / 2 > -0.315 && y + h / 2 < 0))
pieces.length = 0
const lip = 80 * width + 141
reliefDetail(collect, { i: lip, x: 141, z: 80, rise: shelfHeight(lip) })
assert.ok(pieces.some(([, , , , z]) => z > 80.4))

// A ladder may join two elevated decks. Stop and branch from the actual traversed step.
for (const top of ladders) {
  const low = {
    i: top + width,
    x: top % width,
    z: Math.floor(top / width) + 1,
    rise: shelfHeight(top + width),
    kind: 'open',
  }
  const high = { i: top, x: low.x, z: low.z - 1, rise: shelfHeight(top), kind: 'open' }
  const actor = { hero: new T.Group(), surface: terrainHeight }
  Journey.prototype.walk.call(actor, [top + width + 1, top + width, top], () => {})
  assert.deepEqual(actor.motion.arrival, [0, 155, 1005])
  for (const [from, to] of [
    [low, high],
    [high, low],
  ]) {
    for (const v of [0, 0.5, 1]) {
      Journey.prototype.stride.call(actor, from, to, v, 0, 0.5)
      if (v === 0.5) {
        assert.ok(actor.climbing)
        assert.ok(
          actor.hero.position.y > terrainHeight(low) && actor.hero.position.y < terrainHeight(high),
        )
      } else {
        const end = v ? to : from
        assert.equal(actor.hero.position.z, end.z)
        assert.equal(actor.hero.position.y, terrainHeight(end))
      }
    }
  }
}
console.log(
  'Wildlife pools reused eight species, released evicted materials, and preserved ladder endpoints',
)
