import assert from 'node:assert/strict'
import test from 'node:test'
import { buildings } from '../src/game/towns.js'
import { Countryside, hike } from '../src/game/countryside.js'
import { index, layout } from '../src/game/wild-country.js'
import { VariantRepository } from '../src/persistence/variant-repository.js'
import { MemoryStorage } from './helpers.js'
import { StorySession } from '../src/application/story-session.js'
import { CampSession } from '../src/application/camp-session.js'
import { monsterXP, character, recommendation } from '../src/game/adventurer.js'
import { STORY_TASKS } from '../src/game/story-quests.js'
import { decodeAdventurer } from '../src/persistence/adventurer-decoder.js'
import { JsonObjectReader } from '../src/persistence/json-reader.js'
import { Trail } from '../src/game/trail.js'

test('each town has seven working entrances, an open counter and two-way footpaths', () => {
  const land = new Countryside(),
    trail = new Trail(land)
  for (const city of ['camp', 'reed-camp'] as const) {
    const stores = buildings.filter((s) => s.city === city)
    assert.equal(stores.length, 7)
    assert.ok([...land.lots.values()].filter((p) => p.city === city).length > 500)
    const [cx, cz] = layout[city],
      plaza = index(cx, cz)
    const allowed = (n: number) => land.cells[n]?.place === city || trail.safe(n)
    for (const shop of stores) {
      for (const n of [...shop.inside, ...shop.shell]) {
        assert.ok(!land.covered.has(n) && !land.water.has(n))
        assert.equal(land.cells[n]?.plot?.shop, shop)
      }
      assert.ok(!allowed(shop.merchant))
      for (const wall of shop.shell) assert.ok(!allowed(wall))
      for (const path of [hike(plaza, shop.service, allowed), hike(shop.service, plaza, allowed)]) {
        assert.ok(path?.includes(shop.door), city + '/' + shop.trade)
      }
      assert.ok(
        !land.passages.some((r) => r.path.some((i) => shop.shell.has(i) || shop.inside.has(i))),
      )
    }
  }
})

test('forging charges once, changes just one slot and persists across the camp envelope', () => {
  const repo = new VariantRepository(new MemoryStorage())
  const first = new CampSession(repo)
  new StorySession(first)
  first.saveStory(first.story, 350)
  const supplies = first.camp.supplies
  const base = character(first.story)
  assert.ok(first.forge('knife'))
  assert.ok(!first.forge('knife'))
  assert.equal(first.camp.supplies, supplies - 35)
  assert.ok(first.forge('coat'))
  assert.ok(first.forge('sabre'))
  assert.ok(!first.forge('mail'))
  const camp = new CampSession(repo)
  assert.equal(camp.camp.supplies, supplies - 320)
  assert.deepEqual(camp.story.hero?.worn.slice().sort(), ['coat', 'sabre'])
  assert.equal(character(camp.story).attack, base.attack + 4)
  assert.ok(camp.wear('knife'))
  assert.equal(character(camp.story).attack, base.attack + 2)
  assert.equal(character(camp.story).armor, base.armor + 1)
  assert.ok(camp.wear('knife'))
  assert.equal(character(camp.story).attack, base.attack)
  assert.ok(!camp.wear('waders'))
  assert.equal(camp.camp.supplies, supplies - 320)
})

test('gear decoding, quest recommendations and level differences stay bounded', () => {
  const safe = decodeAdventurer(
    JsonObjectReader.from({
      combatXP: -1,
      forged: ['knife', 'sabre', 'fake'],
      worn: ['sabre', 'knife', 'coat', 'fake'],
    }),
  )!
  assert.equal(safe.combatXP, 0)
  assert.equal(safe.worn.length, 1)
  assert.deepEqual(STORY_TASKS.map((t) => t.id).sort(), Object.keys(recommendation).sort())
  assert.equal(
    character({ completed: ['reach-camp', 'reach-camp'] }).xp,
    character({ completed: ['reach-camp'] }).xp,
  )
  assert.equal(monsterXP(100, 1, 7), 0)
  assert.ok(monsterXP(100, 3, 7) < monsterXP(100, 6, 7))
  assert.equal(monsterXP(100, 7, 7), 100)
  assert.ok(monsterXP(100, 8, 7) > 100)
  assert.equal(monsterXP(100, 30, 1), 172)
})
