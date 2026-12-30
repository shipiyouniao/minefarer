import assert from 'node:assert/strict'
import test from 'node:test'
import {
  pastime,
  emptyBook,
  errands,
  crafts,
  waters,
  hookAt,
  recipes,
} from '../src/game/pastimes.js'
import { LineGame, grade, barTime, haulTarget } from '../src/game/angling.js'
import { pieces, rotatePin, joined } from '../src/game/workbench.js'
import { character } from '../src/game/adventurer.js'
import { buildings } from '../src/game/towns.js'
import { Countryside } from '../src/game/countryside.js'
import { Trail } from '../src/game/trail.js'
import { cottage } from '../src/game/house.js'
import { CampSession, EMPTY_STORY } from '../src/application/camp-session.js'
import { StorySession } from '../src/application/story-session.js'
import { MemoryStorage } from './helpers.js'
import { VariantRepository } from '../src/persistence/variant-repository.js'
import { decodeBook } from '../src/persistence/pastimes.js'
import { JsonObjectReader } from '../src/persistence/json-reader.js'
import type { StoryProgress } from '../src/types/story.js'
import type { Trade } from '../src/types/town.js'
import type { Pastimes } from '../src/types/pastimes.js'

const land = new Countryside()
const trail = new Trail(land).checkpoint()
const hero = { combatXP: 0, forged: [], worn: [] }
const trained: Pastimes = {
  ...emptyBook,
  growing: 6,
  angling: 6,
  cuisine: 6,
  tools: ['bamboo', 'hoe', 'pot'],
  recipes: ['soup'],
}

/** Evaluate stage prerequisites at the same square used by the real keeper. */
function counter(trade: Trade, p: StoryProgress): StoryProgress {
  const shop = buildings.find((b) => b.counters.some((c) => c.trade === trade))!
  return {
    ...p,
    campId: shop.city,
    trail: {
      ...(p.trail ?? trail),
      position: shop.counters.find((c) => c.trade === trade)!.service,
    },
  }
}
/** Restore the original orientation by undoing each seeded turn. */
function solve(pattern: number): number[] {
  return pieces(pattern, 0).map((m, i) => {
    for (let j = 0; j < (3 + i) % 4; j++) m = rotatePin(m)
    return m
  })
}
test('each apprenticeship requires a full set of visits, rewards actual adventuring and never repeats', () => {
  const stored = new VariantRepository(new MemoryStorage())
  const camp = new CampSession(stored)
  new StorySession(camp)
  const opened = [
    ...land.sites.map((s) => s.reward),
    buildings.find((b) => b.trade === 'kitchen')!.chest!,
  ]
  const p: StoryProgress = {
    ...camp.story,
    completed: ['meet-guide'],
    facts: ['toma-rescued', 'ferry-channel-cleared', 'reed-camp-reached', 'wreck-silenced'],
    trail: { ...trail, opened },
  }
  camp.saveStory(p)
  for (const craft of crafts) {
    for (const [step, e] of errands[craft].entries()) {
      const a = { type: 'quest' as const, craft, step }
      if (e.need) assert.equal(pastime(counter(e.trade, EMPTY_STORY), 0, a), null)
      assert.equal(pastime({ ...camp.story, trail }, 0, a), null)
      camp.saveStory(counter(e.trade, camp.story))
      if (e.pattern !== undefined) {
        assert.ok(!camp.craft(a))
        assert.ok(!camp.craft({ ...a, tiles: pieces(e.pattern, 0) }))
        assert.ok(!camp.craft({ ...a, tiles: Array(16).fill(15) }))
        assert.ok(camp.craft({ ...a, tiles: solve(e.pattern) }))
      } else if (e.need === 'harvest') {
        assert.ok(!camp.craft(a))
        const prev = camp.story.hero!
        camp.saveStory({
          ...camp.story,
          hero: { ...prev, pastimes: { ...prev.pastimes!, harvests: 1 } },
        })
        assert.ok(camp.craft(a))
      } else assert.ok(camp.craft(a), craft + ' ' + step)
      assert.ok(!camp.craft(a))
      assert.equal(new CampSession(stored).story.hero?.pastimes?.[craft], step + 1)
    }
  }
  const learned = camp.story.hero!.pastimes!
  assert.deepEqual(learned.tools, trained.tools)
  assert.deepEqual(learned.recipes, ['soup'])
})
test('all four piers stand beside water, are passable and offer mutually exclusive catches', () => {
  const seen = new Set()
  const walker = new Trail(land)
  for (const s of waters) {
    assert.ok(walker.safe(s.cell))
    assert.ok(land.water.has(s.cell + s.facing), s.id)
    const p = { ...EMPTY_STORY, trail: { ...trail, position: s.cell } }
    assert.equal(hookAt(p, 'bamboo'), null)
    const basic = { ...p, hero: { ...hero, pastimes: trained } }
    assert.equal(hookAt(basic, 'reel'), null)
    assert.equal(hookAt({ ...basic, trail }, 'bamboo'), null)
    for (const rod of ['bamboo', 'reel'] as const) {
      const at = {
        ...p,
        hero: { ...hero, pastimes: { ...trained, tools: [...trained.tools, 'reel' as const] } },
      }
      const a = { type: 'land' as const, spot: s.id, rod, score: 70 }
      assert.equal(pastime(at, 0, { ...a, score: 69 }), null)
      assert.equal(pastime(at, 0, { ...a, spot: s.id === 'quay' ? 'wood' : 'quay' }), null)
      const first = pastime(at, 0, a)!.hero
      const again = pastime({ ...p, hero: first }, 0, a)!.hero
      const fish = hookAt(at, rod)!
      assert.equal(first.pastimes?.stock[fish], 1)
      assert.equal(again.pastimes?.stock[fish], 2)
      assert.equal(
        character({ completed: [], hero: first }).xp,
        character({ completed: [], hero: again }).xp,
      )
      seen.add(fish)
    }
  }
  assert.equal(seen.size, 8)
})
test('timing follows the music clock, direction errors and the final strike both matter', () => {
  assert.deepEqual([0, -65, 66, 125, 130, 191].map(grade), [3, 3, 2, 2, 1, 0])
  const game = new LineGame(137),
    idle = new LineGame(137),
    spam = new LineGame(137)
  for (const [j, bar] of game.bars.entries())
    for (const beat of bar) {
      for (const [i, key] of beat.keys.entries()) game.play(j * barTime + i * 125, key)
      game.play(j * barTime + beat.at, ' ')
    }
  assert.equal(game.score, 100)
  idle.advance(barTime * 6)
  assert.equal(idle.score, 0)
  for (let t = 0; t < barTime * 6; t += 50) spam.play(t, ' ')
  assert.ok(spam.score < haulTarget)
  for (const errors of [0, 2, 4]) {
    const g = new LineGame(0)
    const time = 2 * barTime
    g.advance(time)
    g.score = 50
    for (let i = 0; i < 4; i++) g.play(time + 100 * i, i < errors ? '→' : '↑')
    g.play(time + 3500, ' ')
    assert.equal(g.score, 70 - 7 * errors)
  }
  const late = new LineGame(0)
  late.advance(8000)
  late.score = 50
  for (let i = 0; i < 4; i++) late.play(8200 + i * 300, '↑')
  late.advance(12000)
  assert.equal(late.score, 40)
})
test('an individual tool and an individual recipe are required even with full ingredients', () => {
  const pot = {
    ...hero,
    house: { ...cottage, radishes: 5 },
    pastimes: { ...trained, stock: { ember: 3 } },
  }
  const k = counter('kitchen', { ...EMPTY_STORY, hero: pot })
  const cook = { type: 'make' as const, dish: 'grill' as const }
  assert.equal(pastime(k, 0, cook), null)
  const buy = { type: 'buy' as const, item: 'grill' as const }
  assert.equal(pastime(k, 64, buy), null)
  const bought = pastime(k, 65, buy)!
  assert.equal(bought.price, 65)
  const known = { ...k, hero: bought.hero }
  assert.equal(pastime(known, 65, buy), null)
  assert.equal(pastime(known, 0, cook), null)
  assert.equal(pastime(k, 999, { ...buy, item: 'feast' }), null)
  assert.ok(pastime(counter('fisher', k), 0, { ...buy, item: 'feast' }))
  assert.equal(pastime(counter('forge', known), 999, { ...buy, item: 'reel' }), null)
  const equipped = pastime(counter('forge', known), 85, { ...buy, item: 'pan' })!
  const ready = { ...k, hero: equipped.hero }
  assert.equal(pastime({ ...ready, trail }, 0, cook), null)
  const made = { ...k, hero: pastime(ready, 0, cook)!.hero }
  assert.equal(made.hero.pastimes?.stock.ember, 2)
  const twice = { ...k, hero: pastime(made, 0, cook)!.hero }
  assert.equal(character(made).attack, 0)
  assert.equal(character(made).xp, character(twice).xp)
  assert.equal(character(made).xp - character(ready).xp, 24)
  assert.equal(recipes.length, 4)
})
test('serving food heals both checkpoints, with no duplication on reload', () => {
  const r = new VariantRepository(new MemoryStorage()),
    camp = new CampSession(r)
  const session = new StorySession(camp)
  session.saveTrail({ ...trail, health: 2 })
  camp.saveStory({
    ...camp.story,
    hero: { ...hero, pastimes: { ...trained, cooked: ['soup'], stock: { soup: 2 } } },
  })
  assert.ok(session.serve('soup'))
  const loaded = new StorySession(new CampSession(r))
  assert.equal(loaded.run?.health, 3)
  assert.equal(loaded.camp.story.trail?.health, 3)
  assert.equal(loaded.camp.story.hero?.pastimes?.stock.soup, 1)
  assert.ok(!loaded.serve('soup'))
})
test('an incomplete or malformed save cannot grant a rod, a meal or an XP bonus', () => {
  const invalid = decodeBook(
    JsonObjectReader.from({
      tools: ['bamboo', 'pot', 'hoe'],
      angling: 5,
      growing: 99,
      cuisine: -1,
      harvests: 300,
      recipes: ['soup'],
      cooked: ['soup'],
      caught: ['ember'],
      stock: { soup: 9 },
    })!,
  )
  assert.deepEqual(invalid, { ...emptyBook, angling: 5 })
  for (let i = 0; i < 3; i++) assert.ok(joined(i, solve(i)))
})
