import assert from 'node:assert/strict'
import { actExpedition } from '../src/game/expedition.js'
import { clueIsolated } from '../src/game/clue-isolation.js'
import { deduceMines } from '../src/game/mine-deduction.js'
import { approachPath } from '../src/game/dungeon-path.js'
import { relayReady } from '../src/game/floor-circuits.js'
import { storyLessonComplete, storyPath } from '../src/game/story.js'
import { steps } from '../src/game/countryside.js'
import type { StoryAction, StoryRun } from '../src/types/story.js'
import type { Expedition, ExpeditionAction } from '../src/types/variants.js'
import type { Animal } from '../src/types/wildlife.js'
import type { Skirmish } from '../src/game/wildlife.js'

/** Solve with public clue constraints, then perform the authored teaching and travel objectives. */
export function solveFloor(
  initial: StoryRun,
  dispatch: (action: StoryAction) => void,
  read: () => StoryRun,
): void {
  if (initial.board.scene.clue !== null)
    dispatch({ type: 'inspect', index: initial.board.scene.clue })
  for (let turn = 0; turn < 100; turn++) {
    const run = read()
    const deduction = deduceMines(run.board.game, run.board.walls)
    for (const index of deduction.mines) dispatch({ type: 'flag', index })
    let changed = false
    for (const index of deduction.safe) {
      const current = read()
      if (
        current.board.game.cells[index]?.visibility !== 'hidden' ||
        !storyPath(current.board, current.player, index)
      )
        continue
      dispatch({ type: 'visit', index })
      changed = true
    }
    for (const control of read().board.scene.mechanisms ?? []) {
      const current = read()
      if (
        !current.operated.includes(control.index) &&
        clueIsolated(current.board, control.index) &&
        storyPath(current.board, current.player, control.index)
      ) {
        dispatch({ type: 'operate', index: control.index })
        changed = true
      }
    }
    if (!changed && !deduction.mines.length) break
  }
  const safe = initial.board.scene.teachingSafe
  if (safe !== null) dispatch({ type: 'visit', index: safe })
  const treasure = initial.board.treasure
  if (treasure !== null) dispatch({ type: 'visit', index: treasure })
  dispatch({ type: 'visit', index: initial.board.exit })
  assert.equal(
    read().player,
    initial.board.exit,
    initial.board.scene.id + ' must be reachable by deduction',
  )
  assert.equal(storyLessonComplete(read()), true)
  assert.equal(read().health, initial.health, 'public deduction never guesses or takes damage')
}

/** Solve the two tower stages using visible numbers and any ready relay. */
export function towerPlan(run: Expedition): ExpeditionAction[] {
  const actions: ExpeditionAction[] = []
  const apply = (action: ExpeditionAction): boolean => {
    const next = actExpedition(run, action)
    if (next === run) return false
    run = next
    actions.push(action)
    return true
  }
  for (let floor = 1; floor <= 3; floor++) {
    for (let turn = 0; turn < 200 && run.phase === 'exploring'; turn++) {
      let changed = false
      const known = deduceMines(run.game, run.walls)
      for (const index of known.mines)
        if (run.game.cells[index]!.visibility === 'hidden')
          changed = apply({ type: 'flag', index }) || changed
      for (const index of known.safe)
        if (
          index !== run.exit &&
          run.game.cells[index]!.visibility === 'hidden' &&
          approachPath(run, index)
        )
          changed = apply({ type: 'reveal', index }) || changed
      for (const relay of run.circuits?.relays ?? [])
        if (relayReady(run, relay))
          changed = apply({ type: 'interact', index: relay.index }) || changed
      if (!changed) break
    }
    if (run.circuits?.record != null) apply({ type: 'move', index: run.circuits.record })
    apply({
      type: run.game.cells[run.exit]!.visibility === 'hidden' ? 'reveal' : 'move',
      index: run.exit,
    })
    if (run.phase === 'exploring') apply({ type: 'move', index: run.exit })
    assert.equal(run.phase, floor === 3 ? 'won' : 'reward')
    if (floor < 3)
      apply(run.offers[0] ? { type: 'relic', relic: run.offers[0] } : { type: 'descend' })
  }
  return actions
}

/** Dodge visible strikes and advance on the current target using the active skirmish budget. */
export function defeatWild(b: Skirmish, d: Animal): void {
  for (let turn = 0; turn < 60 && b.hp && b.life; turn++) {
    const goal = b.lamp >= 0 && !b.focus.exposed ? b.lamp : b.enemy
    const distance = new Map([[goal, 0]])
    for (const [i, n] of distance)
      for (const j of steps(i)) {
        if (!distance.has(j) && b.free(j) && b.trail.safe(j) && !b.trail.land.cells[j]?.plot)
          distance.set(j, n + 1)
      }
    for (let j = 0; j < 6; j++) {
      if (b.act(b.enemy) || !b.points) break
      const best = steps(b.player).find((i) => distance.get(i) === distance.get(b.player)! - 1)
      if (best === undefined || best === b.enemy || !b.act(best)) break
    }
    if (!b.hp) break
    if (b.targets.includes(b.player)) {
      const next = [...distance.keys()].find(
        (i) => i !== b.enemy && !b.targets.includes(i) && typeof b.plan(i) !== 'string',
      )
      if (next !== undefined) b.act(next)
    }
    assert.ok(b.act(-1), d.id + ' turn ' + b.turn + ' at ' + b.player + ' against ' + b.enemy)
  }
  assert.equal(b.hp, 0, d.area)
  assert.ok(!b.act(-1))
}
