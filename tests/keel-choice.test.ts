import assert from 'node:assert/strict'
import test from 'node:test'
import { StorySession } from '../src/application/story-session.js'
import { CampSession } from '../src/application/camp-session.js'
import { VariantRepository } from '../src/persistence/variant-repository.js'
import { Trail } from '../src/game/trail.js'
import { Countryside } from '../src/game/countryside.js'
import { buildings } from '../src/game/towns.js'
import { ferryStops, keelRoute } from '../src/game/old-ferry.js'
import { recordStoryFacts } from '../src/game/story-quests.js'
import { storyTaskLocation } from '../src/game/story-task-location.js'
import { cottage, furnishings } from '../src/game/house.js'
import { MemoryStorage } from './helpers.js'
import { readyChapterTwo } from './recollection-helpers.js'
import type { KeelVisit } from '../src/types/adventurer.js'

const trail = new Trail(new Countryside()).checkpoint()
for (const first of ['fisher', 'boatshop'] as const) {
  for (const choice of ['boatshop', 'fisher'] as const) {
    test('the ferry after ' + first + ' first, with the key at ' + choice, () => {
      const repo = new VariantRepository(new MemoryStorage())
      const camp = readyChapterTwo(repo)
      let session = new StorySession(camp)
      assert.ok(session.travelNorthwest())
      assert.ok(session.completeRegionalScene('reed-arrival'))
      assert.ok(session.completeRegionalScene('ferry-lead'))
      const desk = (visit: KeelVisit) => {
        const shop = buildings.find((b) => b.trade === visit)!
        assert.equal(camp.story.campId, shop.city)
        session.saveTrail({ ...trail, position: shop.counters[0]!.service })
      }
      const other = first === 'boatshop' ? 'fisher' : 'boatshop'
      desk(first)
      assert.ok(!session.settleKeel(first, undefined))
      assert.equal(storyTaskLocation(camp.story, 'silence-wreck'), 'driftwood-bank')
      camp.saveStory(
        recordStoryFacts(camp.story, ['ferry-channel-cleared', 'wreck-rumor', 'wreck-silenced']),
      )
      assert.ok(camp.story.completed.includes('silence-wreck'))
      assert.equal(storyTaskLocation(camp.story, 'silence-wreck'), 'reed-camp')
      assert.ok(!session.settleKeel(first, undefined, true))
      assert.ok(!session.settleKeel(other, undefined))
      assert.ok(session.settleKeel(first, undefined))
      assert.deepEqual(ferryStops(camp.story), [other])
      const heard = camp.story.hero!.keel
      session = new StorySession(new CampSession(repo))
      assert.ok(!session.settleKeel(first, heard, true))
      desk(other)
      assert.ok(session.settleKeel(other, heard))
      assert.equal(camp.story.hero!.keel, 'both')
      desk(choice)
      assert.ok(!session.settleKeel(choice, heard, true))
      assert.ok(!session.settleKeel(choice, 'both'))
      assert.ok(session.settleKeel(choice, 'both', true))
      const route = choice === 'fisher' ? 'ferry' : 'school'
      const errand = choice === 'fisher' ? 'post' : 'loft'
      const gift = choice === 'fisher' ? 'first-bell' : 'seven-sails'
      const missed = choice === 'fisher' ? 'seven-sails' : 'first-bell'
      assert.deepEqual(ferryStops(camp.story), [errand])
      assert.equal(
        storyTaskLocation(camp.story, 'silence-wreck'),
        errand === 'post' ? 'camp' : 'reed-camp',
      )
      assert.ok(!session.settleKeel(choice, 'both', true))
      assert.ok(!session.settleKeel(errand, route))
      assert.ok(!furnishings(camp.story.hero!.keel).includes(gift))
      if (errand === 'post') assert.ok(session.fastTravelCamp('camp'))
      desk(errand)
      assert.ok(session.settleKeel(errand, route))
      assert.ok(!session.settleKeel(errand, route))
      assert.ok(!ferryStops(camp.story).length)
      assert.equal(storyTaskLocation(camp.story, 'silence-wreck'), 'driftwood-bank')
      assert.equal(keelRoute(camp.story.hero!.keel), route)
      if (errand === 'post') assert.ok(session.fastTravelCamp('reed-camp'))
      session.saveTrail({ ...trail, position: buildings.find((b) => b.trade === 'cottage')!.door })
      assert.ok(!camp.house({ type: 'place', piece: missed, slot: 2 }, 1))
      assert.ok(camp.house({ type: 'place', piece: gift, slot: 2 }, 1))
      assert.ok(camp.house({ type: 'place', piece: gift, slot: 3 }, 1))
      const saved = new CampSession(repo).story.hero!
      assert.equal(saved.house!.decor[2], 'empty')
      assert.equal(saved.house!.decor[3], gift)
      assert.equal(saved.letter, 'late')
      assert.equal(keelRoute(saved.keel), route)
    })
  }
}

test('restoring an inconsistent save cannot grant an unearned or duplicate keepsake', () => {
  const repo = new VariantRepository(new MemoryStorage())
  const camp = readyChapterTwo(repo)
  const hero = {
    ...camp.story.hero!,
    keel: 'delivered' as const,
    house: {
      ...cottage,
      decor: ['first-bell', 'first-bell', 'seven-sails', 'bed', 'first-bell'] as const,
    },
  }
  camp.saveStory({ ...camp.story, hero })
  assert.equal(camp.story.hero?.keel, undefined)
  assert.deepEqual(camp.story.hero?.house?.decor, ['bed', 'desk', 'empty', 'bed', 'empty', 'empty'])

  camp.saveStory(recordStoryFacts({ ...camp.story, hero }, ['wreck-silenced']))
  const loaded = new CampSession(repo).story.hero!
  assert.equal(loaded.keel, 'delivered')
  assert.deepEqual(loaded.house?.decor, ['first-bell', 'desk', 'empty', 'bed', 'empty', 'empty'])
})

test('a failed write keeps the handover in this session and leaves the previous save intact', () => {
  const storage = new MemoryStorage()
  const repo = new VariantRepository(storage)
  const camp = readyChapterTwo(repo)
  const session = new StorySession(camp)
  assert.ok(session.travelNorthwest())
  const shop = buildings.find((b) => b.trade === 'fisher')!
  camp.saveStory({
    ...recordStoryFacts(camp.story, ['wreck-silenced']),
    hero: { ...camp.story.hero!, keel: 'both' },
    trail: { ...trail, position: shop.counters[0]!.service },
  })
  storage.setItem = () => {
    throw new Error('quota exceeded')
  }
  assert.ok(session.settleKeel('fisher', 'both', true))
  assert.equal(repo.available, false)
  assert.equal(camp.story.hero?.keel, 'ferry')
  assert.ok(!session.settleKeel('fisher', 'both', true))
  assert.equal(new CampSession(new VariantRepository(storage)).story.hero?.keel, 'both')
})
