import { defeatWild } from './journey-helpers.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { character } from '../src/game/adventurer.js'
import { Skirmish, FieldClock, pursue } from '../src/game/wildlife.js'
import { Countryside, steps } from '../src/game/countryside.js'
import { Trail } from '../src/game/trail.js'
import { VariantRepository } from '../src/persistence/variant-repository.js'
import { MemoryStorage } from './helpers.js'
import { StorySession } from '../src/application/story-session.js'
import { CampSession } from '../src/application/camp-session.js'
import { width, valley, layout, index } from '../src/game/wild-country.js'
import { decodeAdventurer } from '../src/persistence/adventurer-decoder.js'
import { JsonObjectReader, parseJson } from '../src/persistence/json-reader.js'
import { Ecology, species, beastHealth, span } from '../src/game/ecology.js'
import { guardVolley, sentries } from '../src/game/town-watch.js'
import type { Animal } from '../src/types/wildlife.js'

const weapon = { forged: ['paring' as const], worn: ['paring' as const] }
const base = character({ completed: [], hero: { ...weapon, combatXP: 0 } })

const land = new Countryside()
/** Use ordinary measured outdoor fixtures for deterministic combat interactions. */
function animalAt(id: number, position: number): Animal {
  const family = species.find((d) => d.id === id)!
  return { ...family, position, rest: 0, heading: 0, hp: beastHealth(family), activity: 'wander' }
}
const animals = [
  animalAt(1, 25452),
  animalAt(2, 21108),
  animalAt(3, 16814),
  animalAt(4, 19940),
  animalAt(5, 25948),
]
function flock(...list: Animal[]): Ecology {
  const pop = new Ecology(land)
  pop.members.push(...list.map((a) => ({ ...a })))
  return pop
}
function encounter(d: Animal, stats = base, at = d.position - width): Skirmish {
  const trail = new Trail(land)
  trail.position = at
  return new Skirmish({ animal: d, route: [d.position] }, stats, trail, () => true, flock(d))
}
test('connected ranges support all species, independent movement, predation and offscreen replenishment', () => {
  const pop = new Ecology(land)
  for (const s of species) {
    const [x, z] = layout[s.area]
    pop.enter(new Set([s.area]), index(x, z), () => true)
  }
  assert.equal(pop.members.length, species.length)
  const roads = new Set(land.passages.flatMap((r) => r.path))
  let deaths = 0,
    returns = 0
  const actions = new Set<string>()
  for (let k = 0; k < 190; k++) {
    const before = pop.save()
    pop.tick(
      25244,
      () => true,
      () => false,
    )
    const seen = new Set<number>()
    for (const [j, a] of pop.members.entries()) {
      const old = before.members[j]!
      if (old[2] && !a.hp) deaths++
      if (!a.hp) continue
      if (!old[2]) {
        returns++
        assert.ok(span(a.position, 25244) >= 9)
      } else assert.ok(span(old[1], a.position) <= 1)
      assert.ok(!seen.has(a.position) && a.position !== 25244)
      seen.add(a.position)
      assert.ok(
        !roads.has(a.position) && !land.caches.has(a.position) && !land.covered.has(a.position),
      )
      assert.equal(
        valley(a.position % width, Math.floor(a.position / width)),
        ['ray', 'moth', 'crab', 'heron'].includes(a.beast),
      )
      actions.add(a.activity)
    }
  }
  assert.ok(deaths > 0 && returns > 0)
  for (const name of ['stalk', 'escape', 'feed', 'graze', 'glide'])
    assert.ok(actions.has(name), name)
  assert.deepEqual(new Ecology(land, pop.save()).save(), pop.save())
  const a = pop.members[0]!
  pop.retire(a)
  for (let i = 0; i < 90; i++)
    pop.tick(
      25244,
      () => true,
      () => true,
    )
  assert.equal(a.hp, 0)
  pop.tick(
    25244,
    () => true,
    () => false,
  )
  assert.equal(a.hp, beastHealth(a))
})
test('town streets end pursuit immediately and sentries fire only on threats outside', () => {
  for (const post of sentries) {
    assert.ok(land.cells[post]?.plot && !land.cells[post]?.plot?.blocked)
  }
  for (const [id, x, z] of [
    [56, 125, 143],
    [57, 57, 45],
  ] as const) {
    const t = new Trail(land)
    const street = index(x, z)
    const square = street - 2
    const foe = animalAt(id, square)
    t.position = street - 1
    const pop = flock(foe)
    const b = new Skirmish({ animal: foe, route: [square] }, base, t, () => true, pop)
    assert.ok(!b.targets.includes(street))
    assert.ok(b.act(street) && b.escaped)
    assert.equal(b.player, street)
    assert.equal(pop.at(square)?.id, id)
    const friendly = animalAt(1, street - 1)
    assert.equal(guardVolley(land, [friendly], () => true).length, 0)
    assert.equal(guardVolley(land, pop.members, () => false).length, 0)
    for (let n = 0; n < 2; n++) {
      const shots = guardVolley(land, pop.members, (i) => t.safe(i))
      assert.equal(shots.length, 1)
      assert.equal(shots[0]!.cell, square)
      pop.repel(shots[0]!.animal)
    }
    assert.equal(pop.at(square), undefined)
    assert.deepEqual(b.claim(), [])
    assert.equal(b.xp + b.supplies, 0)
    assert.ok(pop.members[0]!.rest > 0)
  }
})
test('short pursuit checks route, noise and escape room', () => {
  for (const d of animals) {
    assert.equal(!!pursue(d, d.position + 2, 5, () => true), d.beast === 'fox')
    assert.equal(
      pursue(d, d.position + 2, 1, () => true),
      null,
    )
    assert.equal(
      pursue(d, d.position + 2, 4, (n) => n !== d.position + 1),
      null,
    )
  }
  const d = animalAt(8, index(133, 52)),
    trail = new Trail(land)
  const clear = (n: number) => trail.safe(n) && n !== d.position
  for (const i of [d.position - 3, d.position - width - 1])
    assert.equal(pursue(d, i, 3, clear), null)
  assert.ok(pursue(d, d.position - 2, 3, clear))
})
function win(d: Animal, at = d.position - width): Skirmish {
  const b = encounter(
    d,
    character({
      completed: [],
      hero: { combatXP: (d.level - 1) * (78 + 6 * d.level), ...weapon },
    }),
    at,
  )
  defeatWild(b, d)
  return b
}

test('each species can be defeated with level-matched equipment on its own terrain', () => {
  for (const s of species) {
    const pop = new Ecology(land)
    const [x, z] = layout[s.area]
    pop.enter(new Set([s.area]), index(x, z), () => true)
    const d = pop.members.find((a) => a.id === s.id)!
    assert.ok(d.hp > 0)
    const point = steps(d.position).find(
      (i) =>
        new Trail(land).safe(i) &&
        !land.cells[i]?.plot &&
        !land.caches.has(i) &&
        !land.cells[i]?.bridge,
    )!
    assert.ok(point, s.area)
    win(d, point)
  }
})
test('interception, line preview, strikes and movement use real map indices', () => {
  const d = animals[1]!
  const t = new Trail(land)
  t.position = d.position + 2
  const b = new Skirmish(
    { animal: d, route: [d.position, d.position + 1] },
    base,
    t,
    (n) => n !== d.position - width,
    flock(d),
  )
  assert.equal(b.enemy, d.position + 1)
  assert.equal(b.player, d.position + 2)
  assert.equal(b.population.at(d.position), undefined)
  assert.equal(b.population.at(b.enemy)?.id, d.id)
  assert.ok(b.free(d.position))
  assert.ok(b.act(b.enemy))
  assert.equal(b.plan(b.enemy), 'spent')
  assert.ok(!b.ground.has(d.position - width))
  const stag = encounter(animals[0]!)
  const preview = stag.targets
  assert.equal(stag.plan(stag.enemy), 'shell')
  assert.ok(stag.act(stag.enemy + 1))
  assert.equal(stag.points, 2)
  assert.equal(stag.plan(stag.enemy - width - 2), 'points')
  assert.deepEqual(stag.targets, preview)
  assert.ok(stag.act(-1) && stag.focus.exposed)
  assert.equal(stag.life, stag.maxLife)
  assert.ok(stag.act(stag.enemy))
  assert.equal(stag.dealt, 2 * base.attack)
})
test('flags, safe digs, chords and explosions round-trip on the same trail after retreat', () => {
  const d = animals[0]!,
    b = encounter(d)
  const mine = d.position + width + 4,
    clue = mine - 1
  assert.ok(land.mines.has(mine))
  assert.ok(b.act(mine, true))
  assert.equal(b.points, b.budget)
  assert.ok(b.act(d.position + 2) && b.act(-1))
  assert.ok(b.act(clue))
  assert.equal(b.player, clue)
  assert.ok(b.act(clue, true))
  assert.ok(b.trail.revealed.has(clue + width))
  const resumed = new Trail(land, b.trail.checkpoint())
  assert.ok(resumed.flags.has(mine))
  assert.equal(resumed.position, clue)
  assert.ok(resumed.revealed.has(clue + width))
  const blast = new Skirmish(
    { animal: d, route: [d.position] },
    base,
    resumed,
    () => true,
    flock(d),
  )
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
  const plain = encounter(animals[0]!),
    b = encounter(animals[0]!, hero)
  assert.equal(b.points, plain.points + 1)
  for (const t of [plain, b]) t.act(-1)
  assert.equal(b.taken, plain.taken - 1)
})
test('wildlife records persist outside of combat and rewards settle once per kill', () => {
  const repo = new VariantRepository(new MemoryStorage()),
    camp = new CampSession(repo),
    session = new StorySession(camp)
  const kill = win(animals[0]!)
  session.saveTrail(kill.trail.checkpoint())
  const money = camp.camp.supplies
  assert.ok(session.settleFight(kill))
  assert.ok(!session.settleFight(kill))
  const next = new CampSession(repo)
  assert.equal(next.story.hero?.combatXP, kill.xp)
  assert.equal(next.camp.supplies, money + kill.supplies)
  assert.deepEqual(next.story.hero?.bestiary, [1])
  assert.equal(next.story.trail?.wildlife?.members[0]?.[2], 0)
  assert.deepEqual(
    decodeAdventurer(JsonObjectReader.from({ bestiary: [-2, 1, 1, 'bad'] }))?.bestiary,
    [1],
  )
  const loss = encounter(animals[1]!)
  for (let i = 0; i < 6; i++) loss.act(-1)
  assert.ok(session.settleFight(loss))
  assert.ok(!session.settleFight(loss))
  assert.equal(next.story.trail?.health, 2)
  assert.equal(next.story.trail?.position, null)
  assert.deepEqual(next.story.hero?.bestiary, [1])
})
test('legacy clear records migrate once even when the save predates the bestiary', () => {
  const old = decodeAdventurer(JsonObjectReader.from({ clearedDens: [21108, 21108, 4] }))
  assert.deepEqual(old?.bestiary, [2])
  const current = decodeAdventurer(
    JsonObjectReader.from({ bestiary: [1, 25452, 30], clearedDens: [21108, 1, 0] }),
  )
  assert.deepEqual(current?.bestiary, [1, 2, 30])
  assert.deepEqual(
    decodeAdventurer(JsonObjectReader.from(parseJson(JSON.stringify(current)))),
    current,
  )
})
test('every species advances on the same turn clock, including a faster ray', () => {
  const clock = new FieldClock()
  for (let k = 0; k < 100; k++) assert.ok(!clock.elapse(500, true))
  assert.equal(clock.remaining, 14000)
  const wave = encounter(animalAt(10, 25452))
  const start = wave.life
  assert.ok(wave.act(-1))
  assert.ok(wave.life < start)
  for (let k = 0; k < 16; k++) assert.ok(!wave.surge(500, false))
  assert.ok(wave.surge(500, false))
  assert.equal(wave.points, wave.budget)
  assert.equal(wave.turn, 3)
  assert.ok(wave.life < start)
})

test('a patrolling predator joins at the turn boundary and attacks the prey only after its warning', () => {
  const moth = animalAt(22, index(43, 36))
  const ray = animalAt(10, index(45, 38))
  const t = new Trail(land)
  t.position = moth.position - width
  const pop = flock(moth, ray)
  const b = new Skirmish(
    { animal: moth, route: [moth.position] },
    character({ completed: [], hero: { combatXP: 2000, ...weapon } }),
    t,
    () => true,
    pop,
  )
  assert.equal(b.alive.length, 1)
  const before = b.focus.animal.hp
  assert.ok(b.act(-1))
  assert.equal(b.alive.length, 2)
  assert.equal(b.alive[1]?.aim, moth.position)
  assert.equal(b.focus.animal.hp, before)
  const oldTurn = b.turn
  for (let j = 0; j < 17; j++) b.surge(500, false)
  assert.equal(b.turn, oldTurn + 1)
  assert.equal(b.focus.animal.hp, before - 4 - ray.level)
  assert.equal(b.claim().length, 0)
  assert.ok(b.alive[1]?.animal.hp)
})
test('a mid-fight kill grants a single journal entry and reward before retreat', () => {
  const t = new Trail(land)
  const beetle = animalAt(14, index(100, 134)),
    fox = animalAt(2, index(99, 137))
  t.position = beetle.position - width
  beetle.hp = 1
  const pop = flock(beetle, fox)
  const session = new StorySession(new CampSession(new VariantRepository(new MemoryStorage())))
  const b = new Skirmish({ animal: beetle, route: [beetle.position] }, base, t, () => true, pop)
  session.saveTrail(t.checkpoint())
  assert.ok(b.act(-1))
  assert.equal(b.alive.length, 2)
  b.focus.exposed = true
  assert.ok(b.act(beetle.position))
  assert.equal(b.alive.length, 1)
  assert.ok(session.settleFight(b))
  const total = session.camp.camp.supplies
  assert.ok(!session.settleFight(b))
  assert.equal(total, session.camp.camp.supplies)
  assert.deepEqual(session.camp.story.hero?.bestiary, [beetle.id])
})

test('taking time on the first board still leaves the guide a way past the fox', () => {
  const pop = new Ecology(land)
  const start = index(84, 121)
  pop.enter(new Set(['trail']), start, () => true)
  for (let turn = 0; turn < 65; turn++)
    pop.tick(
      start,
      () => true,
      () => false,
    )
  const fox = pop.at(index(90, 120))!
  assert.equal(fox.id, 55)
  const trail = new Trail(land)
  const p = index(90, 121)
  trail.position = p
  const contact = pursue(fox, p, 2, (i) => trail.safe(i))!
  const fight = new Skirmish(contact, character({ completed: [] }), trail, () => true, pop)
  assert.ok(fight.act(fight.retreat().at(-1)!))
  assert.ok(fight.escaped)
  assert.ok(fox.rest)
  pop.tick(
    fight.player,
    () => true,
    () => false,
  )
  assert.ok(fox.rest < 2)
})
test('a fox notices a clear approach at five, then follows from its real square after a miss', () => {
  const fox = animalAt(55, index(90, 120))
  assert.ok(pursue(fox, index(95, 120), 3, () => true))
  assert.equal(
    pursue(fox, index(96, 120), 3, () => true),
    null,
  )
  assert.equal(
    pursue(fox, index(95, 120), 3, (n) => n !== index(92, 120)),
    null,
  )
  const trail = new Trail(land)
  trail.position = index(90, 121)
  const pop = flock(fox)
  const fight = new Skirmish(
    { animal: fox, route: [fox.position] },
    character({ completed: [] }),
    trail,
    () => true,
    pop,
  )
  const old = fight.enemy
  assert.ok(fight.act(index(92, 121)))
  const before = fight.targets
  for (let n = 0; n < 28; n++) fight.surge(500, false)
  assert.deepEqual(fight.flash, before)
  assert.ok(steps(old).includes(fight.enemy))
  assert.equal(pop.at(old), undefined)
  assert.equal(pop.at(fight.enemy)?.id, fox.id)
  assert.equal(fight.taken, 0)
  assert.ok(fight.retreat().length)
  const last = fight.enemy
  assert.ok(fight.act(fight.retreat().at(-1)!))
  assert.ok(fight.escaped)
  const restored = new Ecology(land, pop.save()).at(last)!
  assert.equal(restored.id, 55)
  assert.ok(restored.disengaged)
  assert.equal(
    pursue(restored, fight.player, 0, () => true),
    null,
  )
})
test('a pursuing fox keeps the landing tile through escape and reload then walks home', () => {
  const trail = new Trail(land)
  const fox = animalAt(55, index(90, 120))
  trail.position = index(90, 122)
  const source = flock(fox)
  const c = pursue(fox, trail.position, 4, (n) => trail.safe(n))!
  const end = c.route.at(-1)!
  assert.notEqual(end, fox.position)
  const fight = new Skirmish(c, character({ completed: [] }), trail, () => true, source)
  const escape = fight.retreat().at(-1)!
  assert.ok(fight.act(escape) && fight.escaped)
  assert.equal(source.at(end)?.id, 55)
  const pop = new Ecology(land, source.save())
  const animal = pop.at(end)!
  assert.equal(animal.id, 55)
  assert.ok(!pop.range(fox.area).has(end))
  for (let i = 0; i < 6 && !pop.range(fox.area).has(animal.position); i++) {
    const old = animal.position
    pop.tick(
      fight.player,
      (n) => trail.safe(n),
      () => true,
    )
    assert.ok(i < 2 ? animal.position === end : steps(old).includes(animal.position))
  }
  assert.ok(pop.range(fox.area).has(animal.position))
})
test('a distant escape click saves exactly the last animated square within budget', () => {
  const trail = new Trail(land)
  const fox = animalAt(55, index(90, 120))
  trail.position = index(90, 121)
  const contact = pursue(fox, trail.position, 2, (i) => trail.safe(i))!
  const fight = new Skirmish(contact, character({ completed: [] }), trail, () => true, flock(fox))
  const beyond = index(95, 121)
  const plan = fight.plan(beyond)
  assert.ok(typeof plan !== 'string')
  assert.equal(plan.target, index(94, 121))
  assert.equal(plan.path.at(-1), plan.target)
  assert.equal(plan.cost, fight.points)
  assert.ok(fight.act(beyond))
  assert.equal(fight.points, 0)
  assert.ok(fight.escaped)
  assert.equal(fight.player, plan.target)
  assert.equal(new Trail(land, trail.checkpoint()).position, plan.target)
})
test('the unarmed guide takes an available side exit instead of doubling back for the eastern trail', () => {
  const trail = new Trail(land)
  const fox = animalAt(55, index(95, 109))
  trail.position = index(98, 109)
  const contact = pursue(fox, trail.position, 4, (i) => trail.safe(i))!
  const fight = new Skirmish(contact, character({ completed: [] }), trail, () => true, flock(fox))
  const route = fight.retreat()
  assert.ok(fight.act(route.at(-1)!))
  assert.ok(fight.escaped)
})
test('guide gives the starter weapon once and bare hands cannot strike or provoke', () => {
  const repo = new VariantRepository(new MemoryStorage()),
    camp = new CampSession(repo),
    session = new StorySession(camp)
  const empty = character({ completed: [] })
  assert.equal(empty.attack, 0)
  const animal = animals[0]!,
    unarmed = encounter(animal, empty)
  assert.equal(unarmed.plan(unarmed.enemy), 'unarmed')
  assert.ok(!unarmed.act(unarmed.enemy))
  assert.equal(unarmed.focus.animal.hostile, undefined)
  const path = unarmed.retreat()
  assert.ok(path.length > 1)
  assert.ok(unarmed.act(path.at(-1)!))
  assert.ok(unarmed.escaped)
  camp.saveStory({ ...camp.story, completed: ['reach-camp', 'meet-guide'] })
  session.completeDialogue('guide')
  assert.deepEqual(camp.story.hero?.worn, ['paring'])
  assert.ok(character(camp.story).attack > 0)
  camp.wear('paring')
  session.completeDialogue('guide')
  assert.equal(character(camp.story).attack, 0)
  assert.equal(camp.forge('paring'), false)
})
test('hostility survives nearby retreat and reload until the animal is replaced', () => {
  const pop = new Ecology(land)
  const trail = new Trail(land)
  pop.enter(new Set(['trail']), index(83, 119), () => true)
  const a = pop.members.find((m) => m.id === 1)!
  const beside = steps(a.position).find((i) => trail.safe(i) && !pop.at(i))!
  trail.position = beside
  const fight = new Skirmish(
    { animal: a, route: [a.position], opening: true },
    base,
    trail,
    () => true,
    pop,
  )
  assert.ok(a.hostile)
  assert.equal(a.hp, beastHealth(a) - base.attack)
  assert.equal(fight.points, fight.budget - 2)
  const recovered = new Ecology(land, pop.save())
  assert.ok(recovered.at(a.position)?.hostile)
  const foe = recovered.at(a.position)!
  recovered.releaseDistant(beside)
  assert.ok(pursue(foe, beside, 0, (n) => trail.safe(n)))
  recovered.releaseDistant(index(180, 110))
  assert.equal(foe.hp, 0)
  assert.ok(!foe.hostile)
  for (let k = 0; k < 4; k++)
    recovered.tick(
      index(180, 110),
      () => true,
      () => false,
    )
  assert.ok(foe.hp > 0 && !foe.hostile)
  assert.ok(!recovered.save().hostile?.includes(a.id))
})
test('idle wild turns refill the player once, menus do not spend time', () => {
  const b = encounter(animals[0]!)
  for (let t = 0; t < 60; t++) assert.ok(!b.surge(500, true))
  assert.equal(b.turn, 1)
  for (let t = 0; t < 28; t++) b.surge(500, false)
  assert.equal(b.turn, 2)
  assert.ok(b.life < b.maxLife)
  assert.equal(b.points, b.budget)
  assert.equal(b.clock.remaining, b.clock.interval)
})
test('catalogue bonuses count species only once and never grant unarmed attack', () => {
  const stats = (bestiary: number[]) =>
    character({ completed: [], hero: { combatXP: 0, forged: [], worn: [], bestiary } })
  assert.equal(stats([1, 4, 6]).xp, 40)
  assert.equal(stats([1, 2, 10, 11]).armor, 1)
  assert.equal(stats([1, 2, 10, 11]).attack, 0)
})

test('a chapter of mandatory quests and one ordinary local discovery pays for the crossing', async () => {
  const { readyForValley } = await import('../src/game/northwest-world.js')
  const { EMPTY_STORY } = await import('../src/application/camp-session.js')
  const story = {
    ...EMPTY_STORY,
    completed: [
      'reach-camp',
      'meet-guide',
      'survey-road',
      'repair-lift',
      'reach-tower',
      'survey-ridge',
      'find-beacon',
      'restore-west-line',
      'open-blockade',
    ] as const,
    facts: ['chapter-one-cleared'] as const,
  }
  assert.equal(character(story).xp, 845)
  assert.equal(readyForValley(story), false)
  const first = { ...story, hero: { ...weapon, combatXP: 42 + 7 * 3, bestiary: [8] } }
  assert.equal(character(first).level, 8)
  assert.ok(readyForValley(first))
  // Side quests alone cannot stand in for field experience. Even the first woodland encounter
  // at level 7 (zero repeat XP) grants enough one-time survey credit.
  const rescue = { ...story, completed: [...story.completed, 'rescue-toma' as const] }
  assert.ok(character(rescue).level >= 8)
  assert.equal(readyForValley(rescue), false)
  const late = { ...story, hero: { ...weapon, combatXP: 0, bestiary: [1] } }
  assert.equal(character(late).xp, 885)
  assert.ok(readyForValley(late))
  assert.equal(readyForValley({ ...late, completed: [] }), false)
  assert.ok(readyForValley({ ...story, facts: ['chapter-one-cleared', 'reed-camp-reached'] }))
})
