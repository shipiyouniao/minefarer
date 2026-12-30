import assert from 'node:assert/strict'
import test from 'node:test'
import { departPass, dispatchCart, tomaWork, lastCart } from '../src/game/post-cart.js'
import { StorySession } from '../src/application/story-session.js'
import { CampSession } from '../src/application/camp-session.js'
import { VariantRepository } from '../src/persistence/variant-repository.js'
import { MemoryStorage } from './helpers.js'
import { readyChapterTwo } from './recollection-helpers.js'
import type { StoryProgress } from '../src/types/story.js'

test('the last car belongs to one household and cannot be dispatched twice', () => {
  const initial = readyChapterTwo(new VariantRepository(new MemoryStorage())).story
  assert.ok(!lastCart(initial))
  const found: StoryProgress = { ...initial, facts: [...initial.facts!, 'toma-rescued'] }
  assert.equal(departPass(initial).hero?.letter, 'late')
  assert.equal(departPass(found).hero?.letter, 'slept')
  assert.equal(dispatchCart(found, 'supper'), null)
  const held = dispatchCart(found, 'letter')!
  assert.equal(departPass(held).hero?.letter, 'missed')
  const back = dispatchCart(held, 'returned')!
  assert.equal(departPass(back).hero?.letter, 'returned')
  assert.deepEqual(dispatchCart(back, 'letter'), held)
  const mail = dispatchCart(held, 'mail')!,
    food = dispatchCart(held, 'supper')!
  assert.equal(tomaWork(departPass(mail)), 'shipyard')
  assert.equal(tomaWork(departPass(food)), 'counterweight')
  assert.equal(dispatchCart(food, 'mail'), null)
  assert.equal(dispatchCart(mail, 'supper'), null)
  assert.equal(dispatchCart(mail, 'letter'), null)
  assert.equal(tomaWork(departPass(initial)), 'injured')
  assert.equal(tomaWork(departPass(back)), 'prototype')
})
test('a saved promise survives an inspection and seals on either physical or fast departure', () => {
  for (const fast of [false, true]) {
    const repo = new VariantRepository(new MemoryStorage()),
      camp = readyChapterTwo(repo)
    const before = camp.story
    camp.saveStory({
      ...before,
      facts: [...before.facts!, 'toma-rescued'],
      hero: { ...before.hero!, letter: 'letter' },
    })
    const session = new StorySession(new CampSession(repo))
    assert.equal(session.camp.story.hero?.letter, 'letter')
    assert.ok(fast ? session.fastTravelCamp('reed-camp') : session.travelNorthwest())
    const resumed = new StorySession(new CampSession(repo))
    assert.equal(resumed.camp.story.hero?.letter, 'missed')
    assert.ok(resumed.fastTravelCamp('camp'))
    assert.ok(!resumed.dispatchCart('mail'))
    assert.equal(resumed.camp.story.hero?.letter, 'missed')
  }
})
