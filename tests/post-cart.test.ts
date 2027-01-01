import { regionalLines } from '../src/ui/reedhaven-story.js'
import { message } from '../src/i18n.js'
import assert from 'node:assert/strict'
import test from 'node:test'
import { Countryside, inDistrict } from '../src/game/countryside.js'
import { buildings } from '../src/game/towns.js'
import { Trail } from '../src/game/trail.js'
import { campResidents } from '../src/game/regional-camps.js'
import { TOMA_CAMP_CELL } from '../src/game/rail-story.js'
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

test('the last car needs the right person, camp and counter even after restoring a slot', () => {
  const land = new Countryside()
  for (const move of ['mail', 'supper'] as const) {
    const repo = new VariantRepository(new MemoryStorage())
    const camp = readyChapterTwo(repo)
    camp.saveStory({ ...camp.story, facts: [...camp.story.facts!, 'toma-rescued'] })
    const session = new StorySession(camp)
    assert.ok(!session.dispatchCart('letter'))
    assert.ok(session.fastTravelCamp('camp'))
    assert.ok(!session.dispatchCart('letter'))
    assert.ok(session.moveCamp(TOMA_CAMP_CELL))
    assert.ok(session.dispatchCart('letter'))
    assert.ok(session.dispatchCart('returned'))
    const back = new StorySession(new CampSession(repo))
    assert.equal(back.camp.story.hero?.letter, 'returned')
    assert.ok(back.dispatchCart('letter'))
    assert.ok(!back.dispatchCart(move))
    const shop = buildings.find((b) => b.trade === (move === 'mail' ? 'post' : 'kitchen'))!
    back.saveTrail({ ...new Trail(land).checkpoint(), position: shop.counters[0]!.service })
    assert.ok(!back.dispatchCart('returned'))
    assert.ok(!back.dispatchCart(move === 'mail' ? 'supper' : 'mail'))
    assert.ok(back.dispatchCart(move))
    const fresh = new StorySession(new CampSession(repo))
    assert.equal(fresh.camp.story.hero?.letter, move)
    assert.equal(lastCart(fresh.camp.story), false)
    assert.ok(fresh.fastTravelCamp('reed-camp'))
    assert.ok(fresh.fastTravelCamp('camp'))
    const restored = new CampSession(repo).story
    assert.equal(restored.hero?.letter, move)
    assert.equal(restored.hero?.combatXP, 46)
    assert.equal(campResidents(restored, true).includes(TOMA_CAMP_CELL), move === 'supper')
  }
})

test('walking into the valley only closes the opportunity on a successful crossing', () => {
  const land = new Countryside()
  const route = land.passages.find((r) => r.from === 'blockade-pass' && r.to === 'reed-camp')!
  const position = route.path.find((i) => !land.cells[i]?.place && inDistrict(i, route.to))!
  const repo = new VariantRepository(new MemoryStorage())
  const camp = readyChapterTwo(repo)
  const session = new StorySession(camp)
  const memory = new Trail(land).checkpoint()
  assert.ok(!session.arriveOnFoot(route, memory))
  assert.equal(camp.story.hero?.letter, undefined)
  assert.ok(session.arriveOnFoot(route, { ...memory, position }))
  const saved = new CampSession(repo).story
  assert.ok(saved.facts?.includes('reed-camp-reached'))
  assert.equal(saved.hero?.letter, 'late')
  assert.equal(departPass(saved), saved)
})

test('Reedhaven breakfast remembers the cart outcome in each language without granting a second choice', () => {
  const start = readyChapterTwo(new VariantRepository(new MemoryStorage())).story
  const found = { ...start, facts: [...start.facts!, 'toma-rescued' as const] }
  const held = dispatchCart(found, 'letter')!
  for (const [before, branch, actor] of [
    [start, 'injured', 'fisher'],
    [found, 'prototype', 'post'],
    [held, 'prototype', 'post'],
    [dispatchCart(held, 'returned')!, 'prototype', 'post'],
    [dispatchCart(held, 'mail')!, 'shipyard', 'toma'],
    [dispatchCart(held, 'supper')!, 'counterweight', 'nia'],
  ] as const) {
    const crossed = departPass(before)
    for (const lang of ['zh', 'en', 'ja'] as const) {
      const lines = regionalLines(lang, 'reed-arrival', crossed)
      const breakfast = lines.filter((line) => line.morning)
      assert.equal(breakfast.length, 3)
      assert.ok(breakfast.every((line) => line.morning === branch))
      assert.equal(breakfast.at(-1)?.speaker, actor)
      assert.equal(lines[5]?.text, message(lang, 'recollection.arrival-6'))
      if (lang === 'zh') {
        for (const line of [
          ...lines,
          ...regionalLines(lang, 'ferry-lead', crossed),
          ...regionalLines(lang, 'recollection-light', crossed),
        ])
          assert.doesNotMatch(line.text, /[。！？].|[；;]/u)
      }
    }
    assert.equal(
      dispatchCart({ ...crossed, facts: [...crossed.facts!, 'reed-camp-reached'] }, 'mail'),
      null,
    )
  }
})
