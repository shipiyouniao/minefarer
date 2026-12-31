// Run after compiling the tests. Report timing separately from correctness to avoid CI timeouts.
import assert from 'node:assert/strict'
import { causewayLayout, buildCausewayChart } from '../.native/tests/src/game/causeway-layout.js'
import { createExpedition } from '../.native/tests/src/game/expedition.js'
import { causewaySpans } from '../.native/tests/src/game/causeway.js'
import { CURRENT_DEPARTURE } from '../.native/tests/tests/helpers.js'

const wide = buildCausewayChart({
  width: 35,
  height: 27,
  mines: [],
  islands: [
    [1, 1, 15, 25],
    [18, 1, 16, 25],
  ],
  clues: [],
  entrance: 36,
  exit: 765,
  long: false,
  treasures: [],
})
for (const [layout, count] of [
  [causewayLayout(3), 2],
  [wide, 25],
]) {
  const run = {
    ...createExpedition({ ...CURRENT_DEPARTURE, campaign: 'broken-causeway-v1', seed: 0 }),
    ...layout,
    player: layout.entrance,
  }
  const times = []
  for (let j = 0; j < 13; j++) {
    const start = performance.now()
    const options = causewaySpans(run)
    times.push(performance.now() - start)
    assert.equal(options.length, count)
  }
  const { width, height } = run.game.config
  console.log(
    width + '×' + height,
    count + ' spans',
    times.sort((a, b) => a - b)[6].toFixed(3) + 'ms median',
  )
}
