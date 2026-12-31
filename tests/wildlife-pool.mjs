import assert from 'node:assert/strict'
import * as T from 'three'
import { gully, reliefDetail } from '../rendering/world/crags.mjs'
import { Wildlife } from '../rendering/world/wildlife.mjs'
import { poseAnimal } from '../rendering/world/animal-motion.mjs'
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
  const joints = [...m.feet, ...m.wings, m.head, m.tail]
  const pose = () => joints.flatMap((j) => j.rotation.toArray().slice(0, 3))
  poseAnimal(m, 300, 0, false, 0, 0, false)
  const resting = pose()
  poseAnimal(m, 420, 0.25, true, 0, 0, false)
  assert.notDeepEqual(pose(), resting, m.kind + ' gait')
  poseAnimal(m, 420, 0, false, 0.58, 0, false)
  assert.notDeepEqual(
    [...pose(), ...m.body.position.toArray()],
    [...resting, 0, 0, 0],
    m.kind + ' strike',
  )
  poseAnimal(m, 420, 0, false, 0, 0.5, false)
  assert.ok(m.body.rotation.z < 0, m.kind + ' recoil')
}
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

// A charge ends before the first turn. It cannot pin the model back to its entry position.
const scout = others[5]
field.hero = new T.Group()
field.hero.position.set(0, 0, 1)
field.screen = () => ({ visible: false })
field.distance = () => 12
field.view.world.animals = [scout]
animals.show({ animal: scout, route: [5, 4, 3], chargeMs: 600 })
animals.animate(animals.start + 600)
const fox = animals.models.get(scout.id)
assert.equal(fox.root.position.x, 3)
const encounter = (turn, square) => ({
  turn,
  enemy: square,
  flash: [1],
  life: 10,
  hp: 4,
  opponents: [{ id: scout.id, square, aim: 0 }],
})
const first = encounter(1, 3),
  second = encounter(2, 2)
for (const hunt of [first, second]) {
  field.view.world.hunt = hunt
  field.view.world.animals = [{ ...scout, position: hunt.enemy, activity: 'fight' }]
  animals.sync(field.view.world.animals)
}
animals.update(second, first)
animals.animate(fox.action.start + 310)
assert.ok(fox.body.position.z > 0.2)
animals.animate(fox.action.start + 850)
assert.equal(fox.root.position.x, 2)
assert.equal(fox.cell, 2)
animals.show(null)
assert.equal(fox.root.position.x, 2)
delete field.view.world.hunt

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
