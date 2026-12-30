import test from 'node:test'
import assert from 'node:assert/strict'
import { character } from '../src/game/adventurer.js'
import { Skirmish, dens, pursue } from '../src/game/wildlife.js'
import { Countryside, steps } from '../src/game/countryside.js'
import { Trail } from '../src/game/trail.js'
import { VariantRepository } from '../src/persistence/variant-repository.js'
import { MemoryStorage } from './helpers.js'
import { StorySession } from '../src/application/story-session.js'
import { CampSession } from '../src/application/camp-session.js'
import { width, valley } from '../src/game/wild-country.js'
import { decodeAdventurer } from '../src/persistence/adventurer-decoder.js'
import { JsonObjectReader } from '../src/persistence/json-reader.js'
import type { Den } from '../src/types/wildlife.js'

const base = character({ completed: [] })

test('no den obstructs a route, a doorway or an authored puzzle and both biomes have exclusive species', () => {
  const land = new Countryside(),
    trail = new Trail(land)
  for (const d of dens) {
    const i = d.home
    assert.ok(trail.safe(i))
    assert.ok(steps(i).every((n) => trail.safe(n)))
    assert.ok(!land.cells[i]?.site && !land.cells[i]?.plot)
    assert.ok(!land.passages.some((p) => p.path.includes(i)))
    assert.equal(
      valley(i % width, Math.floor(i / width)),
      d.beast === 'moth' || d.beast === 'ray',
      d.area,
    )
  }
})
test('pursuit respects slow walking, lanes, walls and a bounded leash', () => {
  for (const d of dens) {
    const follow = (dx: number, dz: number, walked = 5) =>
      pursue(d, d.home + dx + dz * width, walked, () => true)
    assert.equal(!!follow(2, 0), d.beast === 'fox' || d.beast === 'ray')
    assert.equal(!!follow(2, 1), d.beast === 'fox')
    assert.equal(!!follow(1, 0, 1), d.beast === 'ray')
    assert.equal(!!follow(4, 0), d.beast === 'ray')
    assert.ok(!follow(5, 0))
    assert.ok(!pursue(d, d.home + 2, 5, (n) => n !== d.home + 1))
  }
})

const land = new Countryside()
test('foxes only intercept when the traveler can dodge along known ground', () => {
  const d = dens.find((den) => den.area === 'northwest-bridge')!
  const trail = new Trail(land)
  const clear = (n: number) => trail.safe(n) && n !== d.home
  for (const i of [d.home - 3, d.home - width - 1]) {
    assert.ok(clear(i))
    assert.equal(pursue(d, i, 3, clear), null)
  }

  trail.position = d.home - 2
  const contact = pursue(d, trail.position, 3, clear)
  assert.ok(contact)
  const b = new Skirmish(contact, base, trail, clear)
  assert.ok(b.act(d.home - width - 3) && b.act(-1))
  assert.equal(b.life, b.maxLife)
})

/** Start encounters at actual outdoor coordinates without peeking at hidden terrain. */
function encounter(d: Den, stats = base, at = d.home - width): Skirmish {
  const trail = new Trail(land)
  trail.position = at
  return new Skirmish({ den: d, route: [d.home] }, stats, trail, () => true)
}

/** Pick the closest open, safe destination using only state visible at the start of the turn. */
function win(d: Den): Skirmish {
  const b = encounter(
    d,
    character({
      completed: [],
      hero: { combatXP: (d.level - 1) * (78 + 6 * d.level), forged: [], worn: [] },
    }),
  )
  for (let turn = 0; turn < 60 && b.hp && b.life; turn++) {
    const goal = b.lamp >= 0 && !b.exposed ? b.lamp : b.enemy
    const distance = new Map([[goal, 0]])
    for (const [i, n] of distance)
      for (const j of steps(i)) {
        if (!distance.has(j) && b.ground.has(j) && b.trail.safe(j)) distance.set(j, n + 1)
      }
    for (let j = 0; j < 6; j++) {
      if (b.act(b.enemy) || !b.points) break
      const best = steps(b.player).find((i) => distance.get(i) === distance.get(b.player)! - 1)
      if (best === undefined || best === b.enemy || !b.act(best)) break
    }
    if (!b.hp) break
    if (b.targets.includes(b.player)) {
      const next = [...distance.keys()].find(
        (i) => i !== b.enemy && !b.targets.includes(i) && typeof b.plan(i) !== 'string',
      )
      if (next !== undefined) b.act(next)
    }
    assert.ok(b.act(-1))
  }
  assert.equal(b.hp, 0, d.area)
  assert.ok(!b.act(-1))
  return b
}
test('all thirteen dens can be defeated in place with ordinary movement and level-matched stats', () => {
  for (const d of dens) {
    const b = win(d)
    assert.equal(b.trail.position, b.player)
    assert.equal(b.enemy, d.home)
    assert.ok(
      [...b.ground].every(
        (n) => !land.cells[n]?.place && !land.cells[n]?.plot && !land.caches.has(n),
      ),
    )
    assert.ok(!b.ground.has(b.enemy))
  }
})
test('interception, line preview, strikes and movement use real map indices', () => {
  const d = dens[1]!
  const t = new Trail(land)
  t.position = d.home + 2
  const b = new Skirmish(
    { den: d, route: [d.home, d.home + 1] },
    base,
    t,
    (n) => n !== d.home - width,
  )
  assert.equal(b.enemy, d.home + 1)
  assert.equal(b.player, d.home + 2)
  assert.equal(b.plan(d.home), 'approach')
  assert.ok(b.act(b.enemy))
  assert.equal(b.plan(b.enemy), 'spent')
  assert.ok(!b.ground.has(d.home - width))
  const stag = encounter(dens[0]!)
  const preview = stag.targets
  assert.equal(stag.plan(stag.enemy), 'shell')
  assert.ok(stag.act(stag.enemy + 1))
  assert.equal(stag.points, 2)
  assert.equal(stag.plan(stag.enemy - width - 2), 'points')
  assert.deepEqual(stag.targets, preview)
  assert.ok(stag.act(-1) && stag.exposed)
  assert.equal(stag.life, stag.maxLife)
  assert.ok(stag.act(stag.enemy))
  assert.equal(stag.dealt, 2 * base.attack)
})
test('flags, safe digs, chords and explosions round-trip on the same trail after retreat', () => {
  const d = dens[0]!,
    b = encounter(d)
  const mine = d.home + width + 4,
    clue = mine - 1
  assert.ok(land.mines.has(mine))
  assert.ok(b.act(mine, true))
  assert.equal(b.points, b.budget)
  assert.ok(b.act(d.home + 2) && b.act(-1))
  assert.ok(b.act(clue))
  assert.equal(b.player, clue)
  assert.ok(b.act(clue, true))
  assert.ok(b.trail.revealed.has(clue + width))
  const resumed = new Trail(land, b.trail.checkpoint())
  assert.ok(resumed.flags.has(mine))
  assert.equal(resumed.position, clue)
  assert.ok(resumed.revealed.has(clue + width))
  const blast = new Skirmish({ den: d, route: [d.home] }, base, resumed, () => true)
  assert.ok(blast.act(mine, true) && blast.act(mine))
  assert.equal(blast.player, clue)
  assert.ok(resumed.triggered.has(mine))
  assert.equal(blast.taken, 5)
  assert.equal(resumed.health, 3)
  assert.ok(!blast.act(mine, true))
})
test('boots and armor remain active in the field', () => {
  const hero = character({
    completed: [],
    hero: { combatXP: 0, forged: ['knife', 'coat', 'shoes'], worn: ['knife', 'coat', 'shoes'] },
  })
  const plain = encounter(dens[0]!),
    b = encounter(dens[0]!, hero)
  assert.equal(b.points, plain.points + 1)
  for (const t of [plain, b]) t.act(-1)
  assert.equal(b.taken, plain.taken - 1)
})
test('the bestiary accepts only known kills, including prior cleared dens', () => {
  const d = dens[0]!.home
  assert.deepEqual(
    decodeAdventurer(JsonObjectReader.from({ bestiary: [-2, d, d, 'bogus'] }))?.bestiary,
    [d],
  )
  assert.deepEqual(decodeAdventurer(JsonObjectReader.from({ clearedDens: [d] }))?.bestiary, [d])
})
test('win, replay protection, XP, loss of a heart and a bounded den history persist through the repository', () => {
  const repo = new VariantRepository(new MemoryStorage())
  const camp = new CampSession(repo),
    session = new StorySession(camp)
  const trail = new Trail(new Countryside())
  const den = dens[0]!,
    battle = win(den)
  trail.position = den.home + 1
  session.saveTrail(trail.checkpoint())
  const start = camp.camp.supplies
  assert.ok(session.settleFight(battle))
  assert.ok(!session.settleFight(battle))
  const next = new CampSession(repo)
  assert.equal(next.story.hero?.combatXP, battle.xp)
  assert.equal(next.camp.supplies, start + battle.supplies)
  assert.deepEqual(next.story.hero?.clearedDens, [den.home])
  for (const other of dens.slice(1, 4)) assert.ok(session.settleFight(win(other)))
  assert.deepEqual(
    next.story.hero?.clearedDens,
    dens
      .slice(1, 4)
      .reverse()
      .map((d) => d.home),
  )
  assert.equal(next.story.hero?.bestiary?.length, 4)
  const loss = encounter(dens[4]!)
  for (let i = 0; i < 6; i++) loss.act(-1)
  const before = next.story.hero?.combatXP
  assert.ok(session.settleFight(loss))
  assert.ok(!session.settleFight(loss))
  assert.equal(next.story.hero?.combatXP, before)
  assert.equal(next.story.hero?.bestiary?.length, 4)
  assert.equal(next.story.trail?.health, 2)
  assert.equal(next.story.trail?.position, null)
})
