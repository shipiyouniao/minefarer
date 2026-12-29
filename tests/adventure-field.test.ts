import assert from 'node:assert/strict'
import test from 'node:test'
import { MemoryStorage } from './helpers.js'
import { AdventureStorage } from '../src/platform/adventure-storage.js'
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
