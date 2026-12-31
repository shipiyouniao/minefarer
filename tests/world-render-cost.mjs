// Run after npm run compile. Compare the optimized results to the original exhaustive rules.
import assert from 'node:assert/strict'
import * as T from 'three'
import { cameraLimit } from '../rendering/world/journey.mjs'
import { width, height, size, index } from '../rendering/world/terrain.mjs'
import { survey } from '../rendering/world/navigation.mjs'
import { Stream } from '../rendering/world/stream.mjs'
import { traveler } from '../rendering/traveler.mjs'

const mask = new Uint8Array(width * height)
function reference(x, z) {
  x = Math.max(0, Math.min(width - 1, x))
  z = Math.max(0, Math.min(height - 1, z))
  let best = Infinity,
    dx = 0,
    dz = 0
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue
    const a = (i % width) - x,
      b = Math.floor(i / width) - z
    const d = a * a + b * b
    if (d >= best) continue
    best = d
    dx = a
    dz = b
  }
  if (best < 1) return [x, z]
  const u = Math.max(0, 1 - 1.65 / Math.sqrt(best))
  return [x + dx * u, z + dz * u]
}
const samples = Array.from({ length: 400 }, (_, i) => [
  ((i * 23.17) % (width + 16)) - 8,
  ((i * 13.71) % (height + 16)) - 8,
])
for (const n of [0, 1, 11, 2000]) {
  for (let i = 0; i < n; i++) mask[(i * 811 + 59) % mask.length] = 1
  for (const [x, z] of samples) assert.deepEqual(cameraLimit(mask, x, z), reference(x, z))
}
mask.fill(0)
mask[index(4, 6)] = mask[index(6, 4)] = 1
assert.deepEqual(cameraLimit(mask, 6, 6), reference(6, 6))

// A still frame can move NPCs without repainting the minimap. Pans, rotation, target
// snapshots and real movement must each refresh it. The large map always repaints.
const scene = {
  paper: {},
  chartRevision: 1,
  view: { world: { chartRevision: 1, points: [], targets: [] } },
  focus: { x: 1, z: 1 },
  hero: { position: { x: 1, z: 1 } },
  yaw: 0,
  distance: () => 20,
  camera: { fov: 36, aspect: 1 },
  pitch: 56,
}
let draws = 0
const ctx = new Proxy(
  {
    clearRect() {
      draws++
    },
  },
  { get: (o, k) => o[k] ?? (() => {}) },
)
const canvas = { width: 336, height: 336, getContext: () => ctx }
for (let i = 0; i < 120; i++) survey(scene, canvas, true, true)
assert.equal(draws, 1)
scene.yaw = 1
survey(scene, canvas, true, true)
assert.equal(draws, 1)
survey(scene, canvas, true, false)
scene.focus.x++
survey(scene, canvas, true, false)
scene.hero.position.z++
survey(scene, canvas, true, false)
scene.view = { ...scene.view }
survey(scene, canvas, true, false)
assert.equal(draws, 5)
for (let i = 0; i < 2; i++) survey(scene, { ...canvas }, false, false)
assert.equal(draws, 7)

const stream = new Stream(new T.Group(), { tiles: [], world: { visible: mask, water: new Set() } })
mask.fill(0)
const camera = new T.PerspectiveCamera(47, 1, 0.1, 120)
camera.position.set(40, 22, 40)
camera.lookAt(40, 0, 41)
camera.updateMatrixWorld()
const focus = new T.Vector3(40, 0, 41)
stream.update(camera, focus)
const loaded = [...stream.cache.values()]
assert.ok(loaded.length > 2)
const target = loaded[1]
const corner = target.origin + (size - 1) * (width + 1)
mask[corner] = 1
stream.invalidateFog(mask)
assert.deepEqual(
  loaded.filter((s) => s.stale),
  [target],
)
stream.update(camera, focus)
assert.equal(target.fog.at(-1), 1)
stream.invalidateFog(mask)
assert.ok(loaded.every((s) => !s.stale))
mask[corner] = 0
stream.invalidateFog(mask)
assert.deepEqual(
  loaded.filter((s) => s.stale),
  [target],
)
stream.update(camera, focus)
const seam = loaded.find((slot) => loaded.some((other) => other.origin === slot.origin + size))
assert.ok(seam)
stream.invalidate([{ x: (seam.origin % width) + size - 1, z: Math.floor(seam.origin / width) + 1 }])
assert.equal(loaded.filter((slot) => slot.stale).length, 2)
stream.dispose()

const hero = traveler()
let triangles = 0
hero.hero.traverseVisible((m) => {
  if (m.isMesh) triangles += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3
})
assert.ok(triangles < 50000)
console.log(
  'Camera clamping matches 1601 cases, minimap reuse and fog slots passed, traveler triangles:',
  triangles,
)
