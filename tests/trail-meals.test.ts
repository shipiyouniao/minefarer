import assert from 'node:assert/strict'
import test from 'node:test'
import { readyWreck } from './wreck-helpers.js'
import { finishRecollectionFloor } from './recollection-helpers.js'
import { MemoryStorage, FakeRuntime, CURRENT_DEPARTURE } from './helpers.js'
import { VariantRepository } from '../src/persistence/variant-repository.js'
import { ExpeditionSession } from '../src/application/expedition-session.js'
import { emptyBook } from '../src/game/pastimes.js'
import { createExpedition, actExpedition } from '../src/game/expedition.js'
import { enterEncounter } from '../src/game/encounter-roster.js'
import { tacticalPlan } from '../src/game/tactical-planning.js'
import { canDine } from '../src/game/trail-meals.js'

test('cooking and eating use one shared stock across reload, floor and retreat', () => {
  const storage = new MemoryStorage()
  const repo = new VariantRepository(storage)
  const camp = readyWreck(repo)
  camp.saveStory({
    ...camp.story,
    hero: {
      combatXP: 50,
      worn: [],
      forged: [],
      pastimes: {
        ...emptyBook,
        cuisine: 6,
        recipes: ['soup'],
        cooked: ['soup'],
        tools: ['pot'],
        stock: { soup: 2 },
      },
    },
  })
  repo.saveExpedition({ ...repo.expedition()!, journal: null })
  const s = new ExpeditionSession(repo, new FakeRuntime())
  assert.ok(s.start('explorer', [], 'standard', { floors: ['ordinary'], bosses: ['bastion'] }))
  assert.deepEqual(s.provisions, ['soup'])
  const action = { type: 'meal', dish: 'soup' } as const
  assert.ok(!s.dispatch({ type: 'meal', dish: 'pickle' }))
  assert.ok(s.dispatch(action))
  assert.ok(!s.dispatch(action))
  assert.equal(camp.story.hero?.pastimes?.stock.soup, 1)
  const restored = new ExpeditionSession(repo, new FakeRuntime())
  assert.deepEqual(restored.run, s.run)
  assert.ok(!restored.dispatch(action))
  finishRecollectionFloor(restored)
  assert.equal(restored.run?.phase, 'reward')
  assert.ok(!restored.dispatch(action))
  assert.ok(
    restored.dispatch({ type: 'relic', relic: restored.run!.offers.find((id) => id !== 'aegis')! }),
  )
  assert.equal(restored.run?.meal, undefined)
  // A rejected write must leave the stored journal and pantry together at the last good turn.
  const key = 'minesweeper.variants.v1.expedition'
  const persisted = storage.getItem(key)!
  const blocked = new MemoryStorage()
  blocked.setItem(key, persisted)
  blocked.setItem = () => {
    throw new Error('quota exceeded')
  }
  const volatileRepo = new VariantRepository(blocked)
  const volatile = new ExpeditionSession(volatileRepo, new FakeRuntime())
  assert.ok(volatile.dispatch(action))
  assert.equal(volatileRepo.available, false)
  assert.equal(blocked.getItem(key), persisted)
  assert.deepEqual(new ExpeditionSession(volatileRepo, new FakeRuntime()).provisions, [])

  assert.ok(restored.dispatch(action))
  assert.deepEqual(restored.provisions, [])
  assert.ok(restored.dispatch({ type: 'retreat' }))
  assert.deepEqual(new ExpeditionSession(repo, new FakeRuntime()).provisions, [])
})
test('the last serving cannot be taken twice or heal a defeated player, and a meal never advances an enemy clock', () => {
  const base = createExpedition(CURRENT_DEPARTURE)
  const full = { ...base, probes: 4, scans: 4, shields: 2 }
  for (const dish of ['soup', 'grill', 'pickle', 'feast'] as const) {
    assert.ok(!canDine(full, dish))
    assert.ok(!canDine({ ...base, phase: 'lost', health: 0 }, dish))
    const hungry = { ...base, health: 1 }
    const after = actExpedition(hungry, { type: 'meal', dish })
    assert.ok(after.health > hungry.health && after.health <= after.maxHealth)
    assert.equal(actExpedition(after, { type: 'meal', dish }), after)
  }
  for (const foe of [
    'bastion',
    'brood',
    'echo',
    'matrix',
    'magnetic',
    'mirror',
    'clock',
    'tide',
    'keelcrab',
  ] as const) {
    const active = enterEncounter({
      ...base,
      departure: { ...base.departure, recollection: { floors: ['ordinary'], bosses: [foe] } },
      floor: 3,
    })
    const run = { ...active, health: 1 }
    const action = { type: 'meal', dish: 'feast' } as const
    assert.equal(tacticalPlan(run, action).cost, 0)
    assert.ok(tacticalPlan(run, action).allowed)
    const after = actExpedition(run, action)
    assert.equal(after.health, 7)
    assert.deepEqual(after.encounter, run.encounter)
    assert.equal(after.steps, run.steps + 1)
  }
})
