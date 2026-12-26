import assert from 'node:assert/strict'
import test from 'node:test'
import { encounterShot } from '../src/ui/encounter-shot.js'
import { campaignProgress } from '../src/game/campaign-catalog.js'
import { enterEncounter } from '../src/game/encounter-roster.js'
import { RECOLLECTION_BOSSES } from '../src/game/recollection.js'
import { createExpedition } from '../src/game/expedition.js'
import { CURRENT_DEPARTURE } from './helpers.js'

test('all lantern bosses get an arrival and victory without consuming a move or requiring story progress', () => {
  const progress = campaignProgress(undefined, 'tower-galleries')
  for (const kind of RECOLLECTION_BOSSES) {
    const run = enterEncounter({
      ...createExpedition({
        ...CURRENT_DEPARTURE,
        recollection: { floors: ['ordinary'], bosses: [kind] },
      }),
      floor: 3,
    })
    const foe = run.encounter!
    assert.equal(foe.kind, kind)
    const before = structuredClone(run)
    assert.equal(encounterShot(run, progress), 'arrival', kind)
    assert.deepEqual(run, before)
    assert.equal(encounterShot({ ...run, encounter: { ...foe, turn: 2 } }, progress), null)
    assert.equal(encounterShot({ ...run, phase: 'lost' }, progress), null)
    assert.equal(encounterShot({ ...run, phase: 'retreated' }, progress), null)
    for (const phase of ['reward', 'won'] as const)
      assert.equal(
        encounterShot({ ...run, phase, encounter: { ...foe, health: 0 } }, progress),
        'victory',
      )
  }
})

test('completed campaign dialogue suppresses the arrival on reload and does not suppress a later victory', () => {
  const progress = campaignProgress(undefined, 'wreck-harbor')
  const run = createExpedition({ ...CURRENT_DEPARTURE, campaign: 'wreck-harbor-v3', seed: 0 })
  const battle = enterEncounter({
    ...createExpedition({
      ...CURRENT_DEPARTURE,
      recollection: { floors: ['ordinary'], bosses: ['keelcrab'] },
    }),
    floor: 3,
  })
  const atPier = { ...battle, departure: run.departure, floor: 5 }
  assert.equal(encounterShot(atPier, progress), 'arrival')
  const seen = { ...progress, scenes: ['wreck-crab'] as const }
  assert.equal(encounterShot(atPier, seen), null)
  assert.equal(
    encounterShot(
      { ...atPier, phase: 'won', encounter: { ...battle.encounter!, health: 0 } },
      seen,
    ),
    'victory',
  )
})

test('only the final campaign exit gets a passage, never an ordinary relic choice', () => {
  const progress = campaignProgress(undefined, 'broken-causeway')
  const run = createExpedition({ ...CURRENT_DEPARTURE, campaign: 'broken-causeway-v1', seed: 0 })
  assert.equal(encounterShot(run, progress), null)
  assert.equal(encounterShot({ ...run, phase: 'reward' }, progress), null)
  assert.equal(encounterShot({ ...run, phase: 'won' }, progress), 'passage')
  assert.equal(
    encounterShot({ ...run, phase: 'won', departure: CURRENT_DEPARTURE }, progress),
    null,
  )
})
