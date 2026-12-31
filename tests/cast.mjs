import assert from 'node:assert/strict'
import * as T from 'three'
import { traveler } from '../rendering/traveler.mjs'
import { walkingActor, standingActor, rideCart } from '../rendering/cast.mjs'
import { Seals } from '../rendering/world/seals.mjs'

const box = (root) => new T.Box3().setFromObject(root, true)
const player = traveler()
player.pose(0, 0, false, 0.26, true)
const height = box(player.hero).max.y
const performer = walkingActor('lumi')
const poses = new Set()
for (const gesture of [
  'decline',
  'startle',
  'brace',
  'inspect',
  'listen',
  'raise',
  'sigh',
  'offer',
]) {
  const cue = { start: 0, cast: 'lumi', gesture }
  performer.pose(240, 0, false, 0.26, false, false, cue)
  poses.add(
    [
      performer.head.rotation.x,
      performer.head.rotation.y,
      performer.head.rotation.z,
      performer.limbs[1].arm.rotation.x,
    ].join('/'),
  )
  performer.pose(240, 0, false, 0.26, true, false, cue)
  assert.equal(performer.limbs[1].arm.rotation.x, 0)
  assert.equal(performer.head.rotation.x, -0.26)
}
assert.equal(poses.size, 8)
for (const role of [
  'lumi',
  'nia',
  'toma',
  'watch',
  'professions',
  'mail',
  'fish',
  'meal',
  'chat',
]) {
  const model = walkingActor(role)
  model.pose(0, 0, false, 0.26, true)
  const stand = standingActor(role)
  stand.computeBoundingBox()
  assert.ok(Math.abs(box(model.root).max.y - height) < 0.15, role)
  assert.ok(Math.abs(stand.boundingBox.max.y - box(model.root).max.y) < 0.001)
  assert.equal(standingActor(role), stand)
  const colors = stand.attributes.color
  for (let i = 0; i < colors.count; i++) {
    assert.ok(Number.isFinite(colors.getX(i) + colors.getY(i) + colors.getZ(i)))
  }
  let calls = 0
  model.root.traverseVisible((m) => {
    if (m.isMesh) calls++
  })
  assert.ok(calls <= 10)
  model.pose(618, 0.83, true, 0.26, false)
  assert.notEqual(model.limbs[0].leg.rotation.x, model.limbs[1].leg.rotation.x)
}
const cart = new T.Group()
rideCart(cart)
assert.equal(cart.children.length, 1)
assert.equal(cart.children[0].geometry, standingActor('toma', undefined, 'cart'))
const parent = new T.Group()
const seals = new Seals(parent)
const chest = { i: 0, x: 1, z: 2, icon: 'sealed-chest', kind: 'open' }
const view = { tiles: [chest] }
seals.sync(view.tiles, view, 0, false)
seals.animate(1, false)
assert.equal(seals.active.size, 1)
const band = parent.children[0]
view.tiles[0] = { ...chest, icon: 'treasure' }
seals.sync(view.tiles, view, 100, false)
seals.animate(360, false)
assert.ok(band.material.opacity < 1 && band.material.opacity > 0)
seals.animate(700, false)
assert.equal(band.visible, false)
view.tiles[0] = chest
seals.sync(view.tiles, view, 800, true)
seals.animate(810, true)
assert.equal(parent.children.length, 1)
assert.ok(band.visible && band.material.opacity === 1)
seals.sync([], view, 1000, true)
assert.equal(band.visible, false)
seals.dispose()
assert.equal(parent.children.length, 0)
console.log('Cast scale, joint poses, colors, shared meshes and chest seals passed')
