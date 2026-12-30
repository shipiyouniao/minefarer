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
import { solveBattle } from '../src/game/battle-arena.js'
import { adjacentSteps } from '../src/game/variant-board.js'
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

/** Walk through cells proved safe by the same clue solver used for boss arena validation. */
function win(d: Den): Skirmish {
  const b = new Skirmish(
    d,
    character({
      completed: [],
      hero: { combatXP: (d.level - 1) * (78 + 6 * d.level), forged: [], worn: [] },
    }),
  )
  const solved = solveBattle(b.game, b.walls, b.player)
  for (let turn = 0; turn < 90 && b.hp > 0; turn++) {
    const destination = b.lamp >= 0 && !b.exposed ? b.lamp : b.enemy
    const distance = new Map([[destination, 0]])
    const queue = [destination]
    for (const i of queue)
      for (const n of adjacentSteps(b.game, i)) {
        if (distance.has(n) || solved.cells[n]!.visibility !== 'revealed') continue
        distance.set(n, distance.get(i)! + 1)
        queue.push(n)
      }
    for (let k = 0; k < 6; k++) {
      if (typeof b.plan(b.enemy) !== 'string') {
        assert.ok(b.act(b.enemy))
        if (!b.hp) break
      }
      if (b.player === b.lamp && destination === b.lamp) break
      const best = adjacentSteps(b.game, b.player).find(
        (n) => distance.get(n) === distance.get(b.player)! - 1,
      )
      if (best === undefined || !distance.get(best) || b.points <= 1) break
      assert.ok(b.act(best))
    }
    if (!b.hp) break
    if (b.targets.includes(b.player)) {
      const safe = [...distance.keys()].filter(
        (i) => i !== b.enemy && !b.targets.includes(i) && typeof b.plan(i) !== 'string',
      )
      if (safe.length) assert.ok(b.act(safe[0]!))
    }
    assert.ok(b.act(-1), d.beast)
  }
  assert.equal(b.hp, 0, d.beast + ' ' + d.home)
  assert.ok(!b.act(-1))
  return b
}

test('all dens use solvable guardian minefields and require real contact for a strike', () => {
  for (const d of dens) {
    const b = new Skirmish(d, base)
    assert.ok(b.game.cells.some((c) => c.visibility === 'hidden' && c.mine))
    assert.equal(b.plan(b.enemy), 'range')
    assert.ok(!b.act(b.enemy))
    assert.ok(!b.act(b.player))
    assert.ok(!b.act(999))
    const won = win(d)
    assert.ok(won.turn > 1)
    assert.ok(won.exposed || d.beast === 'ray')
  }
})

test('the forecast freezes through movement, flags and quick opening, and AP limits walking', () => {
  const b = new Skirmish(dens[0]!, base)
  const danger = b.targets
  assert.ok(b.act(12, true))
  assert.ok(b.act(20, true))
  assert.equal(b.points, 4)
  assert.equal(b.game.cells[13]?.visibility, 'revealed')
  assert.ok(b.act(11))
  assert.equal(b.player, 11)
  assert.equal(b.points, 1)
  assert.equal(b.plan(25), 'points')
  assert.deepEqual(b.targets, danger)
  assert.ok(b.act(-1))
  assert.ok(b.exposed)
  assert.equal(b.life, b.maxLife)
  assert.ok(b.act(10) && b.act(9) && b.act(b.enemy))
  assert.equal(b.dealt, 2 * base.attack)
  assert.ok(!b.act(b.enemy))
  assert.ok(b.act(-1))
  assert.equal(b.taken, 0)
  assert.ok(b.act(-1))
  assert.ok(b.taken > 0)
  assert.equal(b.plan(b.enemy), 'shell')
})

test('boots add AP, armor reduces incoming hits, and triggering a mine locks its flag', () => {
  const hero = character({
    completed: [],
    hero: { combatXP: 0, forged: ['knife', 'coat', 'shoes'], worn: ['knife', 'coat', 'shoes'] },
  })
  const d = dens[0]!,
    b = new Skirmish(d, hero),
    plain = new Skirmish(d, base)
  assert.equal(b.points, plain.points + 1)
  for (const t of [b, plain]) t.act(-1)
  assert.equal(b.taken, plain.taken - 1)
  assert.ok(b.act(12))
  assert.equal(b.player, 19)
  assert.equal(b.game.cells[12]!.visibility, 'flagged')
  assert.ok(!b.act(12, true))
  assert.equal(b.taken, 5)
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
  const loss = new Skirmish(den, base)
  for (let i = 0; i < 6; i++) loss.act(-1)
  const before = next.story.hero?.combatXP
  assert.ok(session.settleFight(loss))
  assert.ok(!session.settleFight(loss))
  assert.equal(next.story.hero?.combatXP, before)
  assert.equal(next.story.trail?.health, 2)
  assert.equal(next.story.trail?.position, null)
})
