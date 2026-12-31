import assert from 'node:assert/strict'
import test from 'node:test'
import { Countryside, steps, hike } from '../src/game/countryside.js'
import { Trail } from '../src/game/trail.js'
import { width, index } from '../src/game/wild-country.js'
import { ladders, ledges, stairs, chasm, highBridge, shelfHeight } from '../src/game/escarpments.js'

const land = new Countryside(),
  t = new Trail(land)

test('a cliff has no path or clue through its wall, but stairs share clues across levels', () => {
  let above = 0,
    below = 0
  for (const n of ledges) {
    const around = land.around(n)
    for (const i of around) assert.ok(land.around(i).includes(n))
    if (
      stairs.has(n) &&
      around.some((i) => land.mines.has(i) && shelfHeight(n) !== shelfHeight(i))
    ) {
      above++
      assert.equal(land.nearby.get(n), around.filter((i) => land.mines.has(i)).length)
    }
    if (!land.mines.has(n)) continue
    for (const k of [n - 1, n + 1, n - width, n + width]) {
      if (!land.cells[k] || Math.abs(shelfHeight(n) - shelfHeight(k)) < 0.4) continue
      below++
      assert.ok(!steps(k).includes(n) && !land.around(k).includes(n))
      assert.equal(land.nearby.get(k) ?? 0, land.around(k).filter((i) => land.mines.has(i)).length)
    }
  }
  assert.ok(above && below)
})

test('every walkable step is short or uses a ladder, including both public galleries', () => {
  for (const cell of land.cells) {
    if (!cell || cell.plot?.blocked) continue
    for (const i of steps(cell.i)) {
      const neighbor = land.cells[i]
      if (!neighbor || neighbor.plot?.blocked) continue
      const dy = Math.abs(
        (neighbor.rise ?? 0) +
          (neighbor.plot?.elevation ?? 0) -
          (cell.rise ?? 0) -
          (cell.plot?.elevation ?? 0),
      )
      if (dy > 0.381) assert.ok(Math.abs(i - cell.i) === width && ladders.has(Math.min(i, cell.i)))
    }
  }
  assert.equal(ladders.size, 4)
  for (const i of ladders) {
    assert.deepEqual(t.plan(i, i + width, false)?.path, [i, i + width])
    assert.deepEqual(t.plan(i + width, i, false)?.path, [i + width, i])
    assert.ok(land.around(i).includes(i + width))
  }
})

test('the ridge route really takes the high bridge and the gully cannot be short-cut', () => {
  assert.ok(land.cells.filter(Boolean).length > 23000)
  for (const i of chasm) assert.ok(!land.cells[i] && !t.safe(i) && !land.water.has(i))
  for (const i of highBridge) assert.ok(land.cells[i]?.bridge && t.safe(i))
  const cross = hike(index(143, 81), index(143, 97), (i) => t.safe(i))!
  assert.equal(cross.length, 17)
  assert.ok(cross.every((i) => highBridge.has(i)))
  assert.ok(land.passages.some((r) => r.path.filter((i) => highBridge.has(i)).length >= 17))
})

test('all three lanes of each flight have clear entry and exit landings', () => {
  for (const [i, face] of stairs)
    for (const step of [face, -face]) {
      if (stairs.has(i + step)) continue
      const path = [i, i + step, i + step * 2]
      for (const n of path) assert.ok(land.cells[n] && !land.cells[n]!.plot?.blocked)
      if (i % width !== 102) continue
      assert.deepEqual(t.plan(i, path[2]!, false)?.path, path)
      assert.deepEqual(t.plan(path[2]!, i, false)?.path, path.reverse())
    }
})
