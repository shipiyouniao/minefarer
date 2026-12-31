// Run after npm run build. Compare every visible tile with an uncached frame after each change.
import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'
import * as T from 'three'
import { Residents } from '../rendering/world/residents.mjs'
import { chunk } from '../rendering/world/terrain.mjs'
import { WorldField } from '../.native/app/ui/world-field.js'
import { REED_CAMP } from '../.native/app/game/regional-camps.js'
import { STORY_REVISION, STORY_SCENES } from '../.native/app/game/story-content.js'
import { buildStoryBoard, createStoryRun } from '../.native/app/game/story.js'
import { checkpointStory } from '../.native/app/game/story-checkpoint.js'
import { buildings } from '../.native/app/game/towns.js'
import { cottage } from '../.native/app/game/house.js'
import { index } from '../.native/app/game/wild-country.js'
import { Trail } from '../.native/app/game/trail.js'
import { STARTER } from '../.native/app/game/adventurer.js'
import { EMPTY_STORY } from '../.native/app/application/camp-session.js'
import { EMPTY_CAMP } from '../.native/app/game/expedition.js'

const field = new WorldField()
const terrain = field.land
const root = { querySelectorAll: () => [] }
const home = buildings.find((b) => b.trade === 'cottage')
const pier = buildings.find((b) => b.trade === 'fisher')
const all = STORY_SCENES.map((_, i) => checkpointStory(createStoryRun(i)).scenes[0])
const progress = {
  ...EMPTY_STORY,
  arrived: true,
  campId: 'reed-camp',
  world: { revision: STORY_REVISION, active: null, scenes: all, hasVisited: true },
  facts: [
    'camp-reached',
    'reed-camp-reached',
    'ferry-channel-cleared',
    'west-shortcut',
    'chapter-one-cleared',
  ],
  hero: { ...STARTER, house: cottage },
  mapOwned: true,
}
const state = {
  progress,
  board: buildStoryBoard(REED_CAMP.scene),
  run: null,
  player: 57,
  language: 'zh',
  loadout: { profession: 'explorer', equipment: [] },
  camp: EMPTY_CAMP,
}
const trail = new Trail(terrain)
let passes = 0
let previous = []
const compare = (label) => {
  const s = { ...state, progress: { ...progress, trail: trail.checkpoint() } }
  const frame = field.project(s, root)
  const full = new WorldField().project(s, root)
  assert.equal(frame.player, full.player, label)
  assert.equal(frame.world.interior, full.world.interior, label)
  assert.deepEqual(frame.world.visible, full.world.visible, label)
  assert.deepEqual(frame.world.targets, full.world.targets, label)
  assert.deepEqual(frame.world.points, full.world.points, label)
  assert.equal(frame.tiles.length, full.tiles.length)
  const changed = []
  for (let i = 0; i < Math.max(previous.length, full.tiles.length); i++) {
    if (frame.tiles[i] || full.tiles[i])
      assert.deepEqual(frame.tiles[i], full.tiles[i], label + ' at ' + i)
    if (!isDeepStrictEqual(previous[i], full.tiles[i])) changed.push(i)
  }
  assert.deepEqual(
    frame.world.changed.map((tile) => tile.i),
    changed,
    label + ' changed tiles',
  )
  previous = full.tiles
  passes++
  return frame
}
const safe = [...terrain.covered].filter((i) => !terrain.mines.has(i))
const [a, b] = [...terrain.covered]
const [lamps, sluice, quarry] = terrain.sites
trail.position = pier.door
const arrival = compare('arrival')
assert.equal(arrival.world.points.filter((p) => p.symbol === 'fish').length, 4)
for (const {
  routine: [x, z, u, v],
} of arrival.world.residents) {
  for (let j = 0; j <= Math.hypot(x - u, z - v); j++) {
    const cell = arrival.tiles[index(x + j * Math.sign(u - x), z + j * Math.sign(v - z))]
    assert.ok(cell?.plot && !cell.plot.blocked && !cell.plot.shop)
  }
}
for (const s of terrain.sites) assert.equal(arrival.tiles[s.reward].icon, 'sealed-chest')
trail.position = pier.counters[0].service
const walk = compare('walk')
assert.equal(walk.world.changed.length, 0)
trail.opened.add(pier.chest)
compare('chest')
trail.position = null
const street = compare('leave')
// Resolve an offscreen resident before its chunk is mounted. The clock is deliberately
// far from the resting pose, yet approaching the player must keep the chosen meeting cell.
const meeting = field.neighborCell(5)
assert.equal(meeting, index(86, 46))
const route = field.beside(state, meeting)
assert.ok(route && !route.path.includes(meeting))
assert.ok([1, 208].includes(Math.abs(route.destination - meeting)))
const visible = new Set()
const crowd = new Residents({
  scene: new T.Scene(),
  hero: new T.Group(),
  view: street,
  stream: { visible },
})
crowd.tick(1)
assert.equal(crowd.actors.size, 0)
crowd.talking = { id: 5, cell: meeting }
visible.add(chunk(86, 46))
crowd.tick(0.01)
assert.equal(crowd.positions().get(meeting), 5)
assert.equal(crowd.actors.get(5).root.position.z, 46)
crowd.talking = null
crowd.tick(0.01)
assert.equal(crowd.positions().get(meeting), 5)
field.occupants = new Map([[index(86, 49), 5]])
assert.equal(field.neighborCell(5), index(86, 49))
field.occupants = new Map()
trail.flags.add(a)
compare('flag')
trail.flags.delete(a)
trail.flags.add(b)
compare('swapped flag')
trail.flags.clear()
for (const i of safe.slice(0, 36)) trail.revealed.add(i)
compare('flood')
for (const i of quarry.claims) if (terrain.mines.has(i)) trail.flags.add(i)
assert.equal(compare('quarry').tiles[quarry.reward].icon, 'treasure')
trail.lights = 31
assert.equal(compare('light circuit').tiles[lamps.reward].icon, 'treasure')
trail.winches = 3
assert.equal(compare('drawbridge').tiles[sluice.deck[1]].kind, 'bridge')
trail.winches = 0
compare('retraction')
trail.mirrors[0] ^= 1
compare('turn mirror')
state.language = 'ja'
compare('language')
trail.position = home.door
progress.hero = {
  ...progress.hero,
  keel: 'school',
  house: {
    ...cottage,
    extended: true,
    decor: ['seven-sails', ...cottage.decor.slice(1)],
    planted: [1, 0, 0, 0],
  },
}
assert.equal(compare('new interior').tiles[index(83, 55)].wharf, 'school')
progress.world = { ...progress.world, scenes: [] }
compare('fog')

// A save from another tab can reopen a distant route without adding a new district.
const known = all.slice(0, all.findIndex((s) => s.id === 'quarry-machine') + 1)
progress.world = { ...progress.world, scenes: known }
const locked = compare('known quarry')
progress.world = {
  ...progress.world,
  scenes: known.map((s) =>
    s.id === 'quarry-machine' ? { ...s, operated: [13], collected: true } : s,
  ),
}
const unlocked = compare('haul track opened from another tab')
assert.ok(unlocked.world.chartRevision > locked.world.chartRevision)
console.log(passes + ' terrain projections matched fresh world geometry, markers and discovery')

// The fox is already on the trail before the player has discovered it. Clouds hide its marker.
const first = new WorldField()
const run = createStoryRun(0)
const opening = { ...state, progress: EMPTY_STORY, run, player: run.player, board: run.board }
const start = first.project(opening, root)
assert.ok(first.wildlife.members.some((a) => a.area === 'trail' && a.hp))
assert.ok(start.world.animals.every((a) => start.world.visible[a.position]))
assert.ok(
  first.wildlife.members.some(
    (a) =>
      a.hp && !start.world.visible[a.position] && !start.world.animals.some((d) => d.id === a.id),
  ),
)

// The north rim of the approach lies outside the authored grid. Its east bank can be reached
// without removing the flagged mine between the two halves of the top row.
const approach = createStoryRun(2)
const bank = new WorldField()
const standing = new Trail(bank.land)
standing.position = index(108, 144)
const shore = {
  ...opening,
  run: approach,
  board: approach.board,
  player: approach.player,
  progress: { ...EMPTY_STORY, trail: standing.checkpoint() },
}
bank.project(shore, root)
assert.deepEqual(bank.entry(shore, 14), [standing.position, bank.global(14)])
// The actual approach stays on the visible side of the fog.
assert.ok(bank.entry(shore, 14).every((n) => bank.terrain.world.visible[n]))

// The fog lifts at arbitrary positions, not just on a district transition. No puzzle is solved.
const offRoad = new Trail(bank.land)
const edge = bank.land.cells.find(
  (c) =>
    c &&
    offRoad.safe(c.i) &&
    !bank.terrain.world.visible[c.i] &&
    c.z > 129 &&
    c.z < 162 &&
    c.x > 85 &&
    c.x < 106,
)
assert.ok(edge)
offRoad.position = edge.i
const moved = { ...shore, progress: { ...shore.progress, trail: offRoad.checkpoint() } }
const cleared = bank.project(moved, root)
assert.equal(cleared.player, edge.i)
for (let dx = -4; dx <= 4; dx++)
  for (let dz = -4; dz <= 4; dz++) assert.ok(cleared.world.visible[index(edge.x + dx, edge.z + dz)])
assert.equal(bank.exploration.revealed.size, 0)
assert.equal(
  cleared.world.points.some((p) => p.id === 'reed-camp'),
  false,
)
offRoad.position = null
assert.ok(
  new WorldField().project(
    { ...shore, progress: { ...shore.progress, trail: offRoad.checkpoint() } },
    root,
  ).world.visible[edge.i],
)
