import assert from 'node:assert/strict'
import { actExpedition, frontierCells } from '../src/game/expedition.js'
import { causewaySpans } from '../src/game/causeway.js'
import { walkingPath } from '../src/game/dungeon-path.js'
import { deduceMines } from '../src/game/mine-deduction.js'
import { moorings, yard } from '../src/game/borrowed-lane.js'
import type { Expedition, ExpeditionAction } from '../src/types/variants.js'

/** Walk two different routes from public clues alone. Every crossing goes through the action API. */
export function solveLane(initial: Expedition, eastFirst = false): ExpeditionAction[] {
  let run = initial
  const actions: ExpeditionAction[] = []
  const step = (a: ExpeditionAction) => {
    const next = actExpedition(run, a)
    assert.notEqual(next === run, true, JSON.stringify(a))
    assert.equal(next.health, initial.health)
    run = next
    actions.push(a)
  }
  const find = (cell: number) => {
    for (let i = 0; i < 90; i++) {
      if (walkingPath(run, cell)) return
      const known = deduceMines(run.game, run.walls)
      const frontier = frontierCells(run)
      const safe = known.safe.filter((n) => frontier.has(n))
      const flags = known.mines.filter(
        (n) => run.game.cells[n]?.visibility === 'hidden' && frontier.has(n),
      )
      if (!flags.length && !safe.length)
        throw Error('No deductions at ' + run.player + ' approaching ' + cell)
      for (const index of flags) step({ type: 'flag', index })
      for (const index of safe)
        if (run.game.cells[index]?.visibility === 'hidden') step({ type: 'reveal', index })
    }
    throw Error('Could not approach ' + cell)
  }
  const visit = (index: number) => {
    find(index)
    if (run.player !== index || index === run.exit) step({ type: 'move', index })
  }
  const cross = (x: number, z: number, dx: number, dz: number) => {
    const from = z * 39 + x,
      to = from + dx + 39 * dz
    find(from)
    assert.ok(
      causewaySpans(run).some((s) => s.from === from && s.to === to),
      'bridge ' + from + '→' + to,
    )
    step({ type: 'bridge', from, to })
    visit(to)
    if (Math.abs(dx + dz) === 3) step({ type: 'bridge-pick', board: 0 })
  }
  if (eastFirst) {
    cross(12, 22, 3, 0)
    cross(19, 23, 3, 0)
    visit(moorings[1]!)
    cross(27, 16, -3, 0)
    cross(15, 14, -3, 0)
    cross(9, 11, -3, 0)
    visit(moorings[0]!)
    cross(11, 5, 3, 0)
    cross(19, 10, 0, 3)
  } else {
    cross(5, 17, 0, -3)
    visit(moorings[0]!)
    cross(6, 11, 3, 0)
    cross(12, 14, 3, 0)
    cross(24, 16, 3, 0)
    visit(moorings[1]!)
    cross(28, 16, 0, -3)
  }
  if (eastFirst) cross(21, 13, 3, 0)
  find(yard)
  step({ type: 'bridge-pick', board: 1 })
  cross(31, 8, 5, 0)
  visit(run.exit)
  assert.equal(run.phase, 'won')
  return actions
}
