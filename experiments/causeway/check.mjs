import assert from 'node:assert/strict'
import { solveCauseway } from '../../.native/tests/tests/causeway-helpers.js'
import { actExpedition } from '../../.native/app/game/expedition.js'
import { ATLAS_ROUTES } from '../../.native/app/game/atlas-catalog.js'
import { atlasRouteState } from '../../.native/app/game/atlas-routes.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {
  intent,
  objectChoices,
  onChart,
  start,
  stepIndex,
  survey,
  transition,
  markGlyph,
} from './model.mjs'
import { playRiverLoop, readSettings } from './settings.mjs'
import { traveler } from '../../rendering/traveler.mjs'
import {
  Box3,
  PerspectiveCamera,
  Raycaster,
  Vector3,
  Object3D,
  Group,
  InstancedMesh,
  BoxGeometry,
  MeshBasicMaterial,
} from 'three'
import { CameraGesture } from '../../rendering/gesture.mjs'
import { Valley } from '../../rendering/valley.mjs'
import { drawChart, practiceAtlas } from './charts.mjs'
import { backpack, packTotals } from './backpack.mjs'

const song = {
  start(when, offset) {
    this.offset = offset
  },
}
playRiverLoop(song)
assert.equal(song.loop, true)
assert.equal(song.offset, song.loopStart)
assert.equal(song.loopEnd - song.loopStart, 40)
assert.ok(song.loopStart > 0 && song.loopEnd < 40.48)

// Project points on the visible props at the shallowest tilt, not just their floor centers.
const entry = start()
const flagged = survey(actExpedition(entry, { type: 'flag', index: 190 }))
const picking = Object.assign(Object.create(Valley.prototype), {
  w: 960,
  h: 640,
  camera: new PerspectiveCamera(37, 1.5, 0.08, 160),
  ray: new Raycaster(),
  view: flagged,
  focus: new Vector3(),
  hero: new Object3D(),
  pitch: 36,
  yaw: 0,
  offset: 0,
  picker: new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), flagged.tiles.length),
  reduced: true,
  ground: new Group(),
  hints: new Group(),
  sinking: new InstancedMesh(
    new RoundedBoxGeometry(1, 0.25, 1, 2, 0.068),
    new MeshBasicMaterial(),
    flagged.tiles.length,
  ),
  renderer: { shadowMap: {} },
})
picking.sinking.userData.owners = []
for (const cleared of [false, true]) {
  const { progress } = practiceAtlas(cleared)
  for (const route of ATLAS_ROUTES) {
    const pending = !cleared && route.to === 'upstream-steps'
    assert.equal(atlasRouteState(route, progress, null), pending ? 'uncharted' : 'open', route.to)
  }
}
picking.draw(flagged)
for (const [id, dx, y] of [
  [190, 0.09, 0.9],
  [35, 0, 0.41],
  [48, 0, 1.38],
]) {
  const tile = flagged.tiles[id]
  picking.center(tile.x, tile.z)
  picking.updateCamera(0)
  const p = picking.screen(tile.x + dx, y, tile.z)
  assert.equal(picking.pick(p.x, p.y), id)
}
assert.notEqual(markGlyph.note, markGlyph.safe)
const pawn = traveler()
picking.hero = pawn.hero
picking.draw(flagged)
picking.hero.updateMatrixWorld()
const playerTile = flagged.tiles[entry.player]
picking.center(playerTile.x, playerTile.z)
picking.orbit(-Math.PI / 0.016, 0)
picking.updateCamera(0)
const hood = picking.screen(playerTile.x, 1.14, playerTile.z)
assert.equal(picking.pick(hood.x, hood.y), entry.player)
for (const tool of ['probe', 'sweep']) {
  assert.equal(intent(entry, flagged, 138, tool), null)
  assert.equal(intent(entry, flagged, 0, tool), null)
}

const scanned = survey(actExpedition(entry, { type: 'sweep', row: 2 }))
assert.equal(scanned.tiles[entry.exit].mark, 'safe')
for (const full of [false, true]) {
  const glyphs = []
  const ctx = new Proxy(
    {
      fillText(glyph) {
        glyphs.push(glyph)
      },
    },
    { get: (o, k) => o[k] ?? (() => {}) },
  )
  drawChart({ getContext: () => ctx }, scanned, picking, true, full)
  assert.ok(glyphs.includes('✦') && glyphs.includes('●'))
}
for (const health of [5, 10]) {
  const hit = actExpedition({ ...entry, health }, { type: 'reveal', index: 222 })
  const tile = survey(hit).tiles[222]
  assert.equal(tile.mark, 'triggered')
  assert.equal(tile.number, null)
}
const surveyed = actExpedition(entry, { type: 'probe', index: entry.player })
assert.match(backpack(surveyed, survey(surveyed), false), /暂不可用/)
assert.doesNotMatch(backpack(surveyed, survey(surveyed), false), /已用/)

// Exercise the same pointer logic and camera math without requiring a graphics context.
const from = { x: 414, y: 213 },
  to = { x: 481, y: 269 }
const down = { button: 2, clientX: from.x, clientY: from.y }
const primary = { ...down, button: 0 }
assert.equal(readSettings().north, true)
assert.equal(readSettings().leftPan, true)
for (const leftPan of [true, false]) {
  for (const e of [primary, down]) {
    const gesture = new CameraGesture(e, 25, leftPan)
    assert.equal(gesture.pan, (e.button === 0) === leftPan)
    assert.ok(gesture.isTap(e))
  }
}
assert.equal(new CameraGesture({ ...primary, pointerType: 'touch' }, 25).pan, false)
const click = new CameraGesture(down, 25)
click.move(null, from, { x: from.x + 2, y: from.y + 1 })
assert.ok(click.isTap({ ...down, clientX: from.x + 2 }))
assert.ok(!click.isTap({ ...down, clientX: to.x }))
for (const [pitch, yaw, top] of [
  [36, 0.45, false],
  [61, -1.23, false],
  [52, 0.45, true],
]) {
  const world = Object.assign(Object.create(Valley.prototype), {
    w: 960,
    h: 640,
    camera: new PerspectiveCamera(37, 1.5, 0.08, 160),
    ray: new Raycaster(),
    view: { width: 17, height: 17 },
    focus: new Vector3(8, 0, 8),
    pitch,
    yaw,
    top,
    overheadZoom: 0,
    offset: 0,
    follow: false,
  })
  world.updateCamera(0)
  const anchor = world.groundPoint(from)
  const pan = new CameraGesture(primary, 25)
  world.follow = !top
  pan.move(world, from, to)
  world.updateCamera(0)
  const projected = world.screen(anchor.x, anchor.y, anchor.z)
  assert.ok(Math.hypot(projected.x - to.x, projected.y - to.y) < 1e-6)
  assert.deepEqual([world.pitch, world.yaw, world.top, world.follow], [pitch, yaw, top, false])
  pan.move(world, to, from)
  assert.ok(!pan.isTap(primary))
  assert.ok(world.focus.distanceTo(new Vector3(8, 0, 8)) < 1e-6)
  const rotate = new CameraGesture(down, 25)
  const pivot = world.focus.clone()
  const distanceBeforeTurn = world.distance()
  rotate.move(world, from, to)
  assert.notEqual(world.yaw, yaw)
  if (top) {
    world.updateCamera(0)
    assert.ok(world.top && !world.follow)
    assert.equal(world.pitch, pitch)
    assert.equal(world.distance(), distanceBeforeTurn)
    assert.ok(world.focus.equals(pivot))
    const oldDistance = world.distance()
    world.zoom(-0.15)
    assert.ok(world.top && !world.follow && world.distance() < oldDistance)
    world.orbit(Math.PI / 0.016, 0)
    assert.ok(world.top && !world.follow)
  }
  assert.ok(!rotate.isTap(down))
}

for (let j = 0; j < 4; j++) {
  const yaw = (j * Math.PI) / 2
  const forward = stepIndex(4, 3, 3, 'KeyW', yaw)
  const [x, z] = onChart((forward % 3) - 1, Math.floor(forward / 3) - 1, yaw)
  assert.ok(Math.abs(x) < 1e-8 && Math.abs(z + 1) < 1e-8)
  assert.equal(stepIndex(forward, 3, 3, 'KeyW', yaw), null)
  assert.equal(stepIndex(forward, 3, 3, 'KeyS', yaw), 4)
}
const { hero, pose } = traveler()
for (const stride of [-1, 0, 1]) {
  pose(1000, stride, !!stride, 0.42, false)
  const box = new Box3().setFromObject(hero, true)
  assert.ok(box.min.y > -0.025 && box.min.y < 0.09, 'Boots must touch the ground')
  assert.ok(box.max.y < 1.95 && box.max.y > 1.48, 'Check figure scale and geometry')
}
// Exercise the actual movement clock. Only arrivals can publish a new board.
function playback(initial, action) {
  const { arrivals, next } = transition(initial, action)
  let current = initial
  const world = Object.assign(Object.create(Valley.prototype), {
    view: survey(initial),
    hero: new Object3D(),
    shadow: new Object3D(),
    pose: () => {},
    changed: new Map(),
    pitch: 51,
    motion: null,
  })
  for (const leg of arrivals) {
    const before = current
    let calls = 0
    world.walk(leg.path, () => {
      calls++
      const tile = world.view.tiles[leg.next.player]
      if (leg.path.length > 1) {
        assert.deepEqual([world.hero.position.x, world.hero.position.z], [tile.x, tile.z])
      }
      current = leg.next
      world.view = survey(current)
    })
    if (world.motion) {
      const seconds = world.motion.duration / 1000
      world.animate(100, seconds * 0.85)
      assert.equal(calls, 0)
      assert.equal(current, before)
      assert.deepEqual(world.view, survey(before))
      world.animate(101, seconds * 0.16)
      world.animate(102, 0.1)
    }
    assert.equal(calls, 1)
  }
  assert.equal(current, next)
  assert.deepEqual(current, actExpedition(initial, action))
  return arrivals
}
let quick = start()
for (const index of [173, 188]) quick = actExpedition(quick, { type: 'flag', index })
const opened = playback(quick, { type: 'chord', index: 172 })
assert.deepEqual(
  opened.map((leg) => leg.next.player),
  [190, 156],
)
assert.equal(opened[0].next.game.cells[156].visibility, 'hidden')
assert.ok(!opened[0].next.game.safeMarks.includes(156))
assert.equal(opened[1].next.game.cells[156].visibility, 'revealed')
let bridge = start()
for (const action of [
  { type: 'flag', index: 188 },
  { type: 'reveal', index: 190 },
  { type: 'reveal', index: 240 },
  { type: 'reveal', index: 241 },
  { type: 'reveal', index: 239 },
  { type: 'bridge', from: 155, to: 104 },
  { type: 'flag', index: 173 },
  { type: 'reveal', index: 87 },
  { type: 'flag', index: 36 },
  { type: 'move', index: 155 },
])
  bridge = actExpedition(bridge, action)
assert.equal(survey(bridge).tiles[35].icon, 'treasure')
const deck = survey(bridge)
picking.draw(deck)
picking.hero.updateMatrixWorld()
picking.yaw = 0
// At low pitch the far edge of a moving stone still obscures the next row.
const stone = deck.tiles[55]
assert.equal(stone.kind, 'open')
picking.center(stone.x, stone.z)
picking.updateCamera(0)
picking.changed = new Map([[55, 0]])
picking.lowerTiles(0)
const edge = picking.screen(stone.x, picking.surface(stone, 0), stone.z - 0.38)
assert.equal(picking.pick(edge.x, edge.y), 55)
picking.lowerTiles(461)
assert.equal(picking.pick(edge.x, edge.y), 38)
picking.center(deck.tiles[19].x, deck.tiles[19].z)
picking.updateCamera(0)
picking.ctx = new Proxy({}, { get: (o, k) => o[k] ?? (() => {}) })
picking.changed = new Map()
picking.paintClues(0)
const label19 = picking.labelHits.find((h) => h.index === 19)
assert.equal(picking.pick(label19.x, label19.y), 19)
assert.deepEqual(
  objectChoices(deck, 138, 'explore').map((o) => o.action.type),
  ['bridge-pick', 'move'],
)
assert.deepEqual(
  objectChoices(deck, 138, 'bridge').map((o) => o.action.type),
  ['bridge-pick'],
)
assert.deepEqual(objectChoices(deck, 138, 'probe'), [])
const picked = transition(bridge, objectChoices(deck, 138, 'bridge')[0].action).next
assert.doesNotMatch(backpack(bridge, deck, false), /data-tool="bridge"/)
assert.match(backpack(picked, survey(picked), false), /短桥板/)
assert.match(
  backpack({ ...picked, probes: 0 }, survey(picked), false),
  /data-tool="probe" disabled/,
)
const place = objectChoices(survey(picked), 104, 'bridge')
assert.equal(place.length, 1)
assert.equal(survey(transition(picked, place[0].action).next).tiles[138].kind, 'bridge')
const shore = survey(start(2))
assert.deepEqual(
  objectChoices(shore, shore.player, 'explore').map((o) => o.action.type),
  ['bridge-pick'],
)
assert.deepEqual(playback(bridge, { type: 'move', index: 35 })[0].next.collected, [35])
const through = playback(bridge, { type: 'move', index: 19 })
assert.match(packTotals(through[1].next), /1 \/ 3/)
assert.deepEqual(
  through.map((leg) => leg.next.player),
  [35, 19],
)
assert.equal(through[0].next.loot, through[1].next.loot)
playback(through[1].next, { type: 'bridge-pick', board: 0 })
playback(bridge, { type: 'chord', index: 53 })
let run = start(),
  actions = 0
const orientations = new Set()
for (let n = 1; n <= 3; n++) {
  assert.equal(run.floor, n)
  const view = survey(run)
  for (const t of view.tiles) {
    if (t.kind === 'closed' || t.kind === 'flag') {
      assert.equal(t.number, null)
      assert.equal(intent(run, view, t.i, 'walk'), null)
    }
  }
  const solution = solveCauseway(run)
  assert.ok(solution)
  for (const action of solution.actions) {
    const result = transition(run, action)
    assert.ok(result, JSON.stringify(action))
    if (action.type === 'bridge') {
      const step = action.to > action.from ? 1 : -1
      const vertical = Math.floor(action.to / view.width) !== Math.floor(action.from / view.width)
      const part = survey(result.next).tiles[action.from + step * (vertical ? view.width : 1)]
      assert.equal(part.bridge.vertical, vertical)
      orientations.add(vertical)
    }
    let current = run
    for (const { path, next } of result.arrivals) {
      if (path.length) {
        assert.equal(path[0], current.player)
        assert.equal(path.at(-1), next.player)
      }
      current = next
    }
    assert.equal(current, result.next)
    assert.deepEqual(result.next, actExpedition(run, action))
    run = result.next
    actions++
  }
  if (n < 3) {
    assert.equal(run.phase, 'reward')
    run = transition(
      run,
      run.offers.length ? { type: 'relic', relic: run.offers[0] } : { type: 'descend' },
    ).next
  }
}
assert.equal(run.phase, 'won')
assert.equal(orientations.size, 2)
console.log(
  'Character bounds, heading, hidden clues and three floors verified in',
  actions,
  'actions.',
)
