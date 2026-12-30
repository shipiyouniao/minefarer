import test from 'node:test'
import assert from 'node:assert/strict'
import { windShrines, illuminate, sunlight, starlight } from '../src/game/prism.js'
import type { Prism } from '../src/types/prism.js'
import { CURRENT_DEPARTURE } from './helpers.js'
import { RIDGE_DEPARTURE, solveObservatory } from './observatory-helpers.js'
import { Trail } from '../src/game/trail.js'
import { Countryside } from '../src/game/countryside.js'
import { actExpedition, createExpedition } from '../src/game/expedition.js'
import { decodeTrail } from '../src/persistence/trail-decoder.js'
import { JsonObjectReader, parseJson } from '../src/persistence/json-reader.js'
import { enterEncounter } from '../src/game/encounter-roster.js'

/** Enumerate each optical arrangement, including loops that go nowhere. */
function solution(p: Prism, allow: (n: number) => boolean): number {
  const mask = Array.from({ length: 1 << p.mirrors.length }, (_, i) => i).filter(
    (n) => illuminate(p, n, allow).solved,
  )
  assert.equal(mask.length, 1)
  assert.notEqual(mask[0], p.initial)
  return mask[0]!
}
test('three hilltop installations are solvable on foot without a beam crossing the cliff', () => {
  const land = new Countryside()
  let trail = new Trail(land)
  for (const [j, p] of windShrines.entries()) {
    const clear = (n: number) => trail.safe(n) && land.cells[n]?.rise === land.cells[p.source]?.rise
    const target = solution(p, clear)
    assert.ok(!sunlight(p, p.initial).solved)
    assert.ok(sunlight(p, target).solved)
    for (const n of sunlight(p, target).light.keys()) assert.ok(clear(n))
    trail.position = p.source
    let reward = 0
    for (const [k, n] of p.mirrors.entries()) {
      assert.ok(clear(n))
      if (!(((target ^ p.initial) >> k) & 1)) continue
      reward += trail.apply(trail.plan(trail.position!, n, false)!)
      const data = parseJson(JSON.stringify(trail.checkpoint()))
      trail = new Trail(land, decodeTrail(JsonObjectReader.from(data))!)
    }
    assert.equal(trail.mirrors[j], target)
    assert.equal(reward, 85)
    assert.equal(trail.apply(trail.plan(trail.position!, p.mirrors[0]!, false)!), 0)
    assert.equal(trail.mirrors[j], target)
  }
})
test('all observatory mirrors use revealed paths, reset by floor and never take a second prize', () => {
  let run = createExpedition(RIDGE_DEPARTURE)
  let done = 0
  for (const a of solveObservatory().actions) {
    if ('index' in a && a.index === run.exit && (a.type === 'move' || a.type === 'reveal')) {
      const p = run.prism!
      assert.ok(!run.aligned)
      const mask = solution(
        p,
        (i) =>
          !!run.game.cells[i] &&
          run.game.cells[i]!.visibility === 'revealed' &&
          !run.walls.includes(i),
      )
      for (const [j, i] of p.mirrors.entries()) {
        if (!(((p.initial ^ mask) >> j) & 1)) continue
        const before = run
        run = actExpedition(run, { type: 'interact', index: i })
        assert.notEqual(run, before)
        assert.equal(run.player, i)
      }
      assert.ok(run.aligned && starlight(run, p).solved)
      assert.equal(actExpedition(run, { type: 'interact', index: run.player }), run)
      done++
    }
    run = actExpedition(run, a)
  }
  assert.equal(done, 3)
  assert.equal(run.phase, 'won')
})
test('ordinary recollections have reproducible solutions with no exposure of hidden rays or arena carryover', () => {
  const formations = new Set<string>()
  for (let seed = 0; seed < 128; seed++) {
    const run = createExpedition({
      ...CURRENT_DEPARTURE,
      seed,
      recollection: { floors: ['ordinary'], bosses: ['clock'] },
    })
    const p = run.prism
    if (!p) continue
    formations.add(p.mirrors.join())
    const clear = (i: number) =>
      !!run.game.cells[i] &&
      !run.game.cells[i]!.mine &&
      !run.walls.includes(i) &&
      !run.treasures.includes(i) &&
      i !== run.exit
    solution(p, clear)
    assert.deepEqual(createExpedition(run.departure).prism, p)
    for (const i of starlight(run, p).light.keys())
      assert.equal(run.game.cells[i]!.visibility, 'revealed')
    for (const i of p.mirrors)
      if (run.game.cells[i]!.visibility !== 'revealed')
        assert.equal(actExpedition(run, { type: 'interact', index: i }), run)
    assert.ok(!enterEncounter({ ...run, floor: 3 }).prism)
  }
  assert.ok(formations.size > 30)
})
