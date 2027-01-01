import assert from 'node:assert/strict'
import { actExpedition, frontierCells } from '../src/game/expedition.js'
import { deduceMines } from '../src/game/mine-deduction.js'
import { powerReadiness } from '../src/game/floor-power.js'
import { walkingPath } from '../src/game/dungeon-path.js'
import type { Expedition, ExpeditionAction } from '../src/types/variants.js'

/** Follow visible feeds, never inspect an unknown mine or use a consumable. */
export function solveWheel(start: Expedition): ExpeditionAction[] {
  let run = start
  const actions: ExpeditionAction[] = []
  const play = (a: ExpeditionAction) => {
    const next = actExpedition(run, a)
    if (next === run) return false
    run = next
    actions.push(a)
    return true
  }
  const explore = () => {
    for (let j = 0; j < 100; j++) {
      const n = actions.length
      const known = deduceMines(run.game, run.walls)
      const frontier = frontierCells(run)
      for (const index of known.mines)
        if (run.game.cells[index]!.visibility === 'hidden') play({ type: 'flag', index })
      for (const index of known.safe)
        if (
          index !== run.exit &&
          frontier.has(index) &&
          run.game.cells[index]!.visibility === 'hidden'
        )
          play({ type: 'reveal', index })
      if (n === actions.length) return
    }
    assert.fail('Unsettled deductions')
  }
  for (const index of run.floor === 1
    ? [536, 97, 536, 105]
    : [742, 534, 135, 534, 112, 742, 554, 161, 554, 118]) {
    explore()
    assert.ok(
      play({ type: 'interact', index }),
      [
        run.floor,
        index,
        run.player,
        powerReadiness(run, index),
        walkingPath(run, index)?.length,
        actions.length,
      ].join('/'),
    )
  }
  explore()
  assert.ok(
    play({
      type: run.game.cells[run.exit]!.visibility === 'revealed' ? 'move' : 'reveal',
      index: run.exit,
    }),
    'wheel exit',
  )
  assert.equal(run.phase, run.floor === 1 ? 'reward' : 'won')
  assert.equal(run.health, start.health)
  return actions
}
