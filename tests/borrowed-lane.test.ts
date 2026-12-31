import assert from 'node:assert/strict'
import test from 'node:test'
import { actExpedition, createExpedition } from '../src/game/expedition.js'
import { floorObjectiveComplete } from '../src/game/floor-circuits.js'
import { causewaySpans } from '../src/game/causeway.js'
import { moorings, yard } from '../src/game/borrowed-lane.js'
import { CURRENT_DEPARTURE } from './helpers.js'
import { solveLane } from './lane-helpers.js'

const start = () =>
  createExpedition({ ...CURRENT_DEPARTURE, seed: 0, campaign: 'borrowed-lane-v1' })

test('the mill stands above two distinct lanes with walkable steps and safe moorings', () => {
  const run = start()
  const { lane, water, rocks, planks } = run.causeway!
  const { width, height } = run.game.config
  assert.deepEqual([width, height], [39, 29])
  assert.equal(lane!.levels.length, width * height)
  assert.equal(planks.length, 1)
  assert.equal(actExpedition(run, { type: 'bridge-pick', board: 1 }), run)
  const walls = new Set([...water, ...rocks])
  for (const [i, tier] of lane!.levels.entries()) {
    assert.equal(tier < 0, walls.has(i))
    if (tier < 0) {
      assert.equal(run.game.cells[i]!.mine, false)
      continue
    }
    for (const j of [i + 1, i + width]) {
      const next = lane!.levels[j]!
      if (next >= 0) assert.ok(Math.abs(next - tier) <= 1, 'steep landing ' + i)
    }
  }
  for (const i of [...moorings, yard, run.entrance, run.exit]) {
    assert.equal(run.game.cells[i]!.visibility, 'revealed')
    assert.equal(run.game.cells[i]!.mine, false)
  }
})

for (const east of [false, true])
  test(
    'no guessing from the ' + (east ? 'east' : 'west') + ' landing, then across the flume',
    () => {
      let run = start()
      let released = 0,
        crossed = false
      for (const action of solveLane(run, east)) {
        const floor = run.causeway!
        if (action.type === 'bridge') {
          for (const span of causewaySpans(run))
            assert.equal(floor.lane!.levels[span.from], floor.lane!.levels[span.to])
        }
        run = actExpedition(run, action)
        const count = moorings.filter((i) => run.travelled.includes(i)).length
        if (count === 1) assert.ok(run.travelled.includes(moorings[east ? 1 : 0]!))
        assert.equal(run.causeway!.planks.length, count === 2 ? 2 : 1)
        if (count === 2 && released === 1) {
          assert.deepEqual(run.causeway!.planks[1]!.position, { kind: 'shore', index: yard })
        }
        released = count
        if (action.type === 'bridge-pick' && action.board === 1) {
          assert.equal(released, 2)
          const reset = actExpedition(run, { type: 'bridge-reset' })
          assert.equal(reset.player, run.entrance)
          assert.deepEqual(
            reset.causeway!.planks.map((p) => p.position),
            [{ kind: 'held' }, { kind: 'shore', index: yard }],
          )
          assert.deepEqual(reset.travelled, run.travelled)
          assert.deepEqual(reset.collected, run.collected)
          assert.equal(actExpedition(reset, { type: 'bridge-reset' }), reset)
        }
        if (run.player === 348) crossed = true
        assert.equal(floorObjectiveComplete(run), crossed)
      }
      assert.equal(released, 2)
      assert.ok(crossed)
      assert.equal(run.phase, 'won')
    },
  )
