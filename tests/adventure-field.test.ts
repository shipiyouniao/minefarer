import assert from 'node:assert/strict'
import test from 'node:test'
import { MemoryStorage } from './helpers.js'
import { AdventureStorage, GuestStorage } from '../src/platform/adventure-storage.js'
import { VariantRepository } from '../src/persistence/variant-repository.js'
import { StorySession } from '../src/application/story-session.js'
import { CampSession } from '../src/application/camp-session.js'
import { storyTeachingStep } from '../src/game/story.js'
import { message } from '../src/i18n.js'

test('adventure starts fresh, checkpoints the lesson and never recovers a retired backup', () => {
  const disk = new MemoryStorage()
  const slot = 'minesweeper.variants.v1.expedition'
  disk.setItem(slot, 'retired')
  disk.setItem(slot + '.backup', 'retired backup')
  const storage = new AdventureStorage(disk)
  const open = () => new StorySession(new CampSession(new VariantRepository(storage)))
  const first = open()
  assert.equal(first.run?.floor, 0)
  first.completeDialogue('wake')
  assert.ok(first.dispatch({ type: 'inspect', index: 12 }))
  assert.equal(storyTeachingStep(open().run!), 'flag')
  assert.ok(first.dispatch({ type: 'flag', index: 22 }))
  const resumed = open()
  assert.equal(storyTeachingStep(resumed.run!), 'open')
  assert.ok(resumed.dispatch({ type: 'chord', index: 21 }))
  assert.equal(storyTeachingStep(open().run!), 'travel')
  assert.ok(disk.getItem('minefarer.adventure.v1.backup'))
  assert.equal(disk.getItem(slot), 'retired')
  assert.equal(disk.getItem(slot + '.backup'), 'retired backup')
  storage.setItem('minesweeper.variants.v1.twin', 'test')
  assert.equal(disk.getItem('minesweeper.variants.v1.twin'), 'test')
  storage.removeItem(slot)
  assert.equal(disk.getItem(slot), 'retired')
  assert.equal(storage.getItem(slot), null)
})

test('new field controls and the projected tutorial have three distinct translations', () => {
  for (const key of [
    'field.settings',
    'field.open',
    'field.move',
    'field.follow',
    'field.touch',
  ] as const)
    assert.equal(new Set([message('en', key), message('zh', key), message('ja', key)]).size, 3)
})

test('separate save slots keep their own checkpoints and protect newer data', async () => {
  const { probeSlot, copySlot } = await import('../src/persistence/adventure-slots.js')
  const disk = new MemoryStorage(),
    first = new AdventureStorage(disk),
    second = first.at(2),
    third = first.at(3)
  const key = 'minesweeper.variants.v1.expedition'
  const open = (adapter: AdventureStorage) =>
    new StorySession(new CampSession(new VariantRepository(adapter)))
  const original = open(first)
  original.completeDialogue('wake')
  const checkpoint = first.getItem(key)
  assert.ok(checkpoint)
  assert.equal(copySlot(first, second, null), true)
  second.activate()
  assert.equal(new AdventureStorage(disk).slot, 2)
  assert.equal(probeSlot(third), null)
  assert.equal(second.getItem(key), checkpoint)
  assert.ok(open(second).dispatch({ type: 'inspect', index: 12 }))
  assert.notEqual(second.getItem(key), first.getItem(key))
  assert.equal(first.getItem(key), checkpoint)
  assert.equal(second.getItem(key + '.backup'), checkpoint)
  assert.equal(copySlot(first, second, checkpoint), false)
  third.setItem(key, '{"version":60}')
  assert.equal(probeSlot(third), 'protected')
  assert.equal(copySlot(first, third, third.getItem(key)), false)
  assert.equal(third.getItem(key), '{"version":60}')
  assert.equal(copySlot(second, first, checkpoint), true)
  assert.equal(first.getItem(key + '.backup'), checkpoint)
})

test('all thirty travel slots can start, reopen and refuse stale or protected overwrites', async () => {
  const { adventureSlots } = await import('../src/platform/adventure-storage.js')
  const { adventureKey, startSlot, probeSlot } =
    await import('../src/persistence/adventure-slots.js')
  const disk = new MemoryStorage()
  assert.deepEqual(
    adventureSlots,
    Array.from({ length: 30 }, (_, i) => i + 1),
  )
  const pinned = new AdventureStorage(disk)
  for (const id of adventureSlots) {
    const slot = pinned.at(id)
    assert.equal(probeSlot(slot), null)
    assert.equal(startSlot(slot, null), true)
    assert.ok(probeSlot(slot) && probeSlot(slot) !== 'protected')
    slot.activate()
    assert.equal(new AdventureStorage(disk).slot, id)
    assert.equal(startSlot(slot, null), false)
  }
  assert.equal(pinned.slot, 1)
  const final = pinned.at(30)
  const save = final.getItem(adventureKey)
  assert.ok(save)
  final.setItem(adventureKey, '{"version":70}')
  assert.equal(startSlot(final, save), false)
  assert.equal(startSlot(final, final.getItem(adventureKey)), false)
  assert.equal(final.getItem(adventureKey), '{"version":70}')
  final.removeItem(adventureKey)
  final.setItem(adventureKey + '.backup', save)
  assert.equal(startSlot(final, null), false)
  assert.equal(probeSlot(final), 'protected')
})

test('guests share an isolated checkpoint across the present journey only', () => {
  const storage = new GuestStorage()
  const repository = new VariantRepository(storage)
  assert.equal(repository.slots, null)
  const story = new StorySession(new CampSession(repository))
  story.completeDialogue('wake')
  assert.ok(story.dispatch({ type: 'inspect', index: 12 }))
  const stage = repository.forCampaign('tower-galleries')
  const before = stage.expedition()
  assert.ok(before)
  assert.equal(stage.slots, null)
  stage.saveExpedition(before)
  const returned = new StorySession(new CampSession(repository))
  assert.equal(storyTeachingStep(returned.run!), 'flag')
  assert.equal(new VariantRepository(new GuestStorage()).expedition(), null)
})
