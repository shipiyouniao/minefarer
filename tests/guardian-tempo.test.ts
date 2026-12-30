import { atlasRegionForFloor } from '../src/game/atlas-regions.js'
import { createExpedition } from '../src/game/expedition.js'
import { CURRENT_DEPARTURE } from './helpers.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { TurnWindow, guardianWindow } from '../src/game/guardian-tempo.js'

test('every guardian advances after a finite turn window', () => {
  for (const id of [
    'echo',
    'matrix',
    'keelcrab',
    'mirror',
    'brood',
    'magnetic',
    'bastion',
  ] as const)
    assert.ok(guardianWindow(id) >= 30000 && guardianWindow(id) <= 45000)
  assert.equal(guardianWindow('clock'), 30000)
  assert.equal(guardianWindow('tide'), 45000)
})

test('an inactive window never catches up, resets on redraw or fires twice', () => {
  const turns = new TurnWindow()
  turns.enter('clock/1', 600)
  assert.equal(turns.advance(10, false), false)
  assert.equal(turns.advance(310, false), false)
  turns.enter('clock/1', 600)
  assert.equal(turns.remaining, 300)
  assert.equal(turns.advance(400, true), false)
  assert.equal(turns.advance(65400, true), false)
  assert.equal(turns.advance(80000, false), false)
  assert.equal(turns.remaining, 300)
  assert.equal(turns.advance(80300, false), true)
  assert.equal(turns.advance(80600, false), false)
  turns.enter('clock/2', 800)
  assert.equal(turns.advance(90500, false), false)
  assert.equal(turns.remaining, 800)
  assert.equal(turns.advance(120000, false), false)
  assert.equal(turns.remaining, 400)
  turns.enter('', 0)
  assert.equal(turns.advance(140000, false), false)
})

test('music follows the physical entrance of each campaign revision and the active memory terrain', () => {
  const stage = createExpedition({ ...CURRENT_DEPARTURE, campaign: 'reed-channels-v3' })
  assert.equal(atlasRegionForFloor(stage), 'reedbank')
  assert.equal(atlasRegionForFloor({ ...stage, departure: CURRENT_DEPARTURE }), 'reedbank')
  const oldWaterway = createExpedition({ ...CURRENT_DEPARTURE, campaign: 'old-waterway-v1' })
  assert.equal(atlasRegionForFloor(oldWaterway), 'woodland')
})
