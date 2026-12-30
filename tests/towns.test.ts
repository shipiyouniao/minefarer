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

test('shops, homes and the cottage have working entrances, an open counter and two-way footpaths', () => {
  const land = new Countryside(),
    trail = new Trail(land)
  for (const city of ['camp', 'reed-camp'] as const) {
    const stores = buildings.filter((s) => s.city === city)
    assert.equal(stores.length, city === 'camp' ? 10 : 11)
    assert.ok([...land.lots.values()].filter((p) => p.city === city).length > 500)
    const [cx, cz] = layout[city],
      plaza = index(cx, cz)
    const allowed = (n: number) => land.cells[n]?.place === city || trail.safe(n)
    for (const shop of stores) {
      for (const n of [...shop.inside, ...shop.shell]) {
        assert.ok(!land.covered.has(n) && !land.water.has(n))
        assert.equal(land.cells[n]?.plot?.shop, shop)
      }
      assert.ok(hike(plaza, shop.door, allowed), shop.trade)
      for (const keeper of shop.counters) {
        assert.ok(!allowed(keeper.merchant))
        for (const wall of shop.shell) assert.ok(!allowed(wall))
        for (const path of [
          hike(plaza, keeper.service, allowed),
          hike(keeper.service, plaza, allowed),
        ]) {
          assert.ok(path?.includes(shop.door), city + '/' + shop.trade)
        }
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
  assert.equal(character(first.story).attack, 0)
  assert.ok(!first.forge('knife'))
  first.saveStory({ ...first.story, completed: ['reach-camp', 'meet-guide'] })
  const supplies = first.camp.supplies
  const base = character(first.story)
  assert.equal(base.attack, 0)
  assert.ok(first.forge('knife'))
  assert.ok(!first.forge('knife'))
  assert.equal(first.camp.supplies, supplies - 35)
  assert.ok(first.forge('coat'))
  assert.ok(first.forge('sabre'))
  assert.ok(!first.forge('mail'))
  const camp = new CampSession(repo)
  assert.equal(camp.camp.supplies, supplies - 320)
  assert.deepEqual(camp.story.hero?.worn.slice().sort(), ['coat', 'sabre'])
  assert.equal(character(camp.story).attack, 8 + Math.floor((base.level - 1) * 0.75))
  assert.ok(camp.wear('knife'))
  assert.equal(character(camp.story).attack, 6 + Math.floor((base.level - 1) * 0.75))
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

test('an indoor find is claimed on arrival and its reward survives reload without respawning', () => {
  const land = new Countryside()
  for (const house of buildings) {
    if (house.chest === undefined) continue
    const t = new Trail(land)
    const a = t.plan(house.door, house.chest, false)
    assert.ok(a)
    assert.equal(t.opened.size, 0)
    assert.equal(t.apply(a), house.city === 'camp' ? 90 : 145)
    const restored = new Trail(land, t.checkpoint())
    assert.ok(restored.opened.has(house.chest))
    assert.equal(restored.apply(a), 0)
  }
})

test('cottage crops, improvements and first furniture changes follow the chosen story save', async () => {
  const { cottage, cropTime, extensionCost, improve } = await import('../src/game/house.js')
  const { EMPTY_STORY } = await import('../src/application/camp-session.js')
  const p = { ...EMPTY_STORY, facts: ['ferry-channel-cleared' as const] }
  assert.equal(improve(EMPTY_STORY, 1000, { type: 'plot', slot: 1 }, 1), null)
  assert.equal(improve(p, 0, { type: 'plot', slot: 0 }, 1), null)
  const { emptyBook } = await import('../src/game/pastimes.js')
  const hero = {
    combatXP: 0,
    forged: [],
    worn: [],
    pastimes: { ...emptyBook, growing: 6, tools: ['hoe' as const] },
  }
  assert.equal(improve({ ...p, hero }, 0, { type: 'plot', slot: 0 }, 1), null)
  const home = {
    ...p,
    hero,
    campId: 'reed-camp' as const,
    trail: { ...new Trail(new Countryside()).checkpoint(), position: index(104, 33) },
  }
  const a = improve(home, 0, { type: 'plot', slot: 0 }, 1)!
  const h = { ...home, hero: { ...hero, house: a } }
  assert.equal(improve(h, 0, { type: 'plot', slot: 0 }, cropTime), null)
  assert.equal(improve(h, 0, { type: 'plot', slot: 0 }, cropTime + 1)?.radishes, 1)
  assert.equal(improve(h, extensionCost - 1, { type: 'extend' }, 0), null)
  assert.equal(improve(h, 0, { type: 'place', piece: 'desk', slot: 4 }, 0), null)
  const b = improve(h, extensionCost, { type: 'extend' }, 0)!
  const next = { ...p, hero: { ...h.hero, house: b } }
  assert.equal(improve(next, extensionCost, { type: 'extend' }, 0), null)
  assert.equal(improve(next, 0, { type: 'place', slot: 5, piece: 'vase' }, 0)?.decor[5], 'vase')
  assert.equal(cottage.decor[5], 'empty')
  const decoded = decodeAdventurer(
    JsonObjectReader.from({
      house: { ...b, decor: ['bogus'], planted: [-1, '77', 6], radishes: -2 },
    }),
  )
  assert.deepEqual(decoded?.house?.planted, [0, 0, 6, 0])
  assert.equal(decoded?.house?.decor[0], 'bed')
  assert.equal(decoded?.house?.radishes, 0)
})

test('rotated buildings keep their outside aprons clear and their gallery upstairs', () => {
  const land = new Countryside(),
    trail = new Trail(land)
  for (const city of ['camp', 'reed-camp'] as const) {
    const stores = buildings.filter((s) => s.city === city)
    assert.equal(new Set(stores.map((s) => s.front)).size, 4)
    for (const shop of stores) {
      assert.ok(trail.safe(shop.door + shop.front), city + '/' + shop.trade)
      const heights = new Set([...shop.inside, ...shop.shell].map((i) => land.cells[i]?.rise ?? 0))
      assert.equal(heights.size, 1, city + '/' + shop.trade)
      if (shop.trade !== 'missions') continue
      assert.ok(shop.landing)
      const up = shop.counters.find((c) => c.trade === 'equipment')!.service
      assert.equal(land.lots.get(up)?.elevation, 1.9)
      for (const [start, end] of [
        [shop.door, up],
        [up, shop.door],
      ] as const) {
        const path = hike(start, end, (i) => trail.safe(i))
        assert.ok(path)
        assert.equal(path.filter((i) => land.lots.get(i)?.stair).length, 4)
        for (let n = 1; n < path.length; n++) {
          const d =
            (land.lots.get(path[n]!)?.elevation ?? 0) -
            (land.lots.get(path[n - 1]!)?.elevation ?? 0)
          assert.ok(Math.abs(d) < 0.39)
        }
      }
    }
  }
})
