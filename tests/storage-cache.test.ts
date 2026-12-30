import assert from 'node:assert/strict'
import test from 'node:test'
import { AdventureStorage } from '../src/platform/adventure-storage.js'
import { VariantRepository } from '../src/persistence/variant-repository.js'
import { CampSession } from '../src/application/camp-session.js'
import { StorySession } from '../src/application/story-session.js'
import { MemoryStorage } from './helpers.js'

test('a field snapshot uses one read and sees another tab changing the same slot', () => {
  const disk = new MemoryStorage()
  const slot = new AdventureStorage(disk)
  const reader = new VariantRepository(slot)
  const camp = new CampSession(reader)
  const session = new StorySession(camp)
  session.completeDialogue('wake')
  const original = reader.expedition()!
  let calls = 0
  const get = disk.getItem.bind(disk)
  disk.getItem = (k) => {
    calls++
    return get(k)
  }
  assert.equal(camp.snapshot().progress, original.story)
  assert.equal(calls, 1)
  assert.equal(reader.expedition(), original)
  disk.setItem('minesweeper.variants.v1.twin', 'invalid')
  assert.equal(reader.twin(), null)
  assert.ok(reader.recovered)
  assert.equal(reader.expedition(), original)
  assert.ok(!reader.recovered)
  const writer = new VariantRepository(slot)
  const copy = writer.expedition()!
  writer.saveExpedition({ ...copy, camp: { ...copy.camp, supplies: 77 } })
  const updated = camp.snapshot()
  assert.equal(updated.camp.supplies, 77)
  assert.deepEqual(updated.progress, original.story)
  assert.notEqual(reader.expedition(), original)
  const backup = slot.getItem('minesweeper.variants.v1.expedition.backup')!
  slot.setItem('minesweeper.variants.v1.expedition', 'broken')
  const restored = reader.expedition()
  assert.ok(reader.recovered)
  assert.deepEqual(restored, original)
  writer.saveExpedition(copy)
  assert.equal(slot.getItem('minesweeper.variants.v1.expedition.backup'), backup)
  assert.deepEqual(reader.expedition(), original)
  assert.ok(!reader.recovered)
})

test('a cached slot still protects an unsupported replacement and a lost write stays in memory', () => {
  const disk = new MemoryStorage()
  const first = new VariantRepository(disk)
  new StorySession(new CampSession(first)).completeDialogue('wake')
  const save = first.expedition()!
  const raw = 'minesweeper.variants.v1.expedition'
  const future = disk.getItem(raw)!.replace('"schemaVersion":4', '"schemaVersion":9001')
  assert.match(future, /9001/)
  disk.setItem(raw, future)
  first.saveExpedition(save)
  assert.equal(disk.getItem(raw), future)
  assert.ok(first.storyReadOnly)

  const storage = new MemoryStorage()
  const repo = new VariantRepository(storage)
  repo.saveExpedition(save)
  assert.ok(repo.expedition())
  storage.setItem = () => {
    throw Error('quota')
  }
  repo.saveExpedition({ ...save, camp: { ...save.camp, supplies: 320 } })
  assert.equal(repo.available, false)
  assert.equal(repo.expedition()!.camp.supplies, 320)
  assert.equal(new VariantRepository(storage).expedition()!.camp.supplies, save.camp.supplies)
})
