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
import type { Den, Tactic } from '../src/types/wildlife.js'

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

function win(d: Den): Skirmish {
  const battle = new Skirmish(d, base)
  for (let i = 0; i < 60 && battle.hp; i++) {
    const t = battle.tell
    let move: Tactic = 'trick'
    if (t === 'winded') move = 'strike'
    if (t === 'charge' || t === 'dive') move = 'dodge'
    if ((t === 'left' || t === 'right') && battle.left !== (t === 'left')) move = 'strike'
    assert.ok(battle.act(move))
  }
  assert.equal(battle.hp, 0)
  assert.equal(battle.life, battle.maxLife)
  assert.ok(!battle.act('strike'))
  return battle
}

test('every animal can be countered, though blindly striking breaks against shells and heals a veiled moth', () => {
  for (const d of dens) win(d)
  const a = new Skirmish(dens[0]!, base)
  a.act('strike')
  assert.equal(a.dealt, 0)
  assert.ok(a.taken > 0)
  const b = new Skirmish(
    dens.find((d) => d.beast === 'moth')!,
    base,
  )
  b.act('strike')
  b.act('strike')
  assert.equal(b.hp, b.maxFoe)
})
test('equipped gear changes combat values and exhausted dodges leave the turn untouched', () => {
  const hero = character({
    completed: [],
    hero: { combatXP: 0, forged: ['knife', 'coat', 'shoes'], worn: ['knife', 'coat', 'shoes'] },
  })
  const d = dens[0]!,
    battle = new Skirmish(d, hero),
    unarmed = new Skirmish(d, base)
  assert.equal(battle.stamina, unarmed.stamina + 1)
  for (const b of [battle, unarmed]) b.act('strike')
  assert.equal(battle.taken, unarmed.taken - 1)
  for (let i = 0; i < battle.maxStamina; i++) assert.ok(battle.act('dodge'))
  assert.equal(battle.stamina, 0)
  assert.ok(!battle.act('dodge'))
  assert.equal(battle.tell, 'shell')
  assert.ok(battle.act('trick'))
  assert.equal(battle.stamina, 1)
  assert.ok(battle.act('dodge'))
  assert.ok(battle.act('strike'))
  assert.equal(battle.dealt, 2 * (base.attack + 2))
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
  for (let i = 0; i < 6; i++) loss.act('strike')
  const before = next.story.hero?.combatXP
  assert.ok(session.settleFight(loss))
  assert.ok(!session.settleFight(loss))
  assert.equal(next.story.hero?.combatXP, before)
  assert.equal(next.story.trail?.health, 2)
  assert.equal(next.story.trail?.position, null)
})
