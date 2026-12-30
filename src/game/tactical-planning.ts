import { canDine } from './trail-meals.js'
import { activeRegion, matrixHealthFloor } from './matrix-logic.js'
import { keelcrabPlan } from './keelcrab-battle.js'
import { tideHealthFloor } from './tide-battle.js'
import { canUseExpeditionSonar, echoCandidates } from './expedition-sonar.js'
import { approachPath, walkingPath } from './dungeon-path.js'
import { adjacentSteps } from './variant-board.js'
import { neighbors } from './engine.js'
import { walkingPointCost } from './combat-relics.js'
import { occupied } from './dungeon-occupancy.js'
import { oppositeMirror } from './mirror-state.js'
import { magneticLurePath } from './magnetic-field.js'
import type { Expedition, ExpeditionAction } from '../types/variants.js'
import type { TacticalPlan, TacticalReason } from '../types/tactical.js'

/** Use only public state when choosing whether a cell click means movement, a control, or attack. */
export function tacticalCellAction(run: Expedition, index: number): ExpeditionAction {
  const encounter = run.encounter
  if (encounter?.kind === 'echo' && encounter.bodies.includes(index))
    return {
      type:
        encounter.exposedUntil >= encounter.turn &&
        echoCandidates(run).length === 1 &&
        echoCandidates(run)[0] === index
          ? 'attack'
          : 'interact',
      index,
    }

  if (encounter) {
    if (
      encounter.kind === 'clock' &&
      encounter.hourglasses.some((glass) => glass.index === index && !glass.used) &&
      encounter.spells.some((spell) => !spell.redirected) &&
      run.game.cells[index]?.visibility === 'revealed' &&
      (run.player === index || adjacentSteps(run.game, run.player).includes(index))
    )
      return { type: 'interact', index }

    if (
      encounter.kind === 'magnetic' &&
      index !== encounter.boss &&
      encounter.anchors.some(
        (entry) => entry.index === index && (!entry.calibrated || run.player === index),
      ) &&
      run.game.cells[index]?.visibility === 'revealed' &&
      (run.player === index || adjacentSteps(run.game, run.player).includes(index))
    )
      return { type: 'interact', index }

    if (
      encounter.kind === 'mirror' &&
      encounter[encounter.active].seal.active &&
      encounter[encounter.active].seal.index === index &&
      run.game.cells[index]?.visibility === 'revealed' &&
      (run.player === index || adjacentSteps(run.game, run.player).includes(index))
    )
      return { type: 'interact', index }

    if (
      encounter.kind === 'bastion' &&
      encounter.pylons.some((pylon) => pylon.index === index && pylon.active)
    ) {
      if (run.game.cells[index]?.visibility !== 'revealed') return { type: 'reveal', index }
      if (run.player === index || adjacentSteps(run.game, run.player).includes(index))
        return { type: 'interact', index }
    }

    if (
      encounter.kind === 'bastion' &&
      index === encounter.boss &&
      !encounter.pylons.some((pylon) => pylon.active) &&
      encounter.exposedUntil < encounter.turn
    )
      return { type: 'interact', index }

    if (
      encounter.kind === 'brood' &&
      encounter.nests.includes(index) &&
      run.game.cells[index]?.visibility === 'revealed' &&
      (run.player === index || adjacentSteps(run.game, run.player).includes(index))
    )
      return { type: 'interact', index }
  }

  if (run.encounter?.boss === index) return { type: 'attack' }

  if (
    ((run.encounter?.kind === 'bastion' &&
      run.encounter.pylons.some((pylon) => pylon.index === index && pylon.active)) ||
      (run.encounter?.kind === 'brood' && occupied(run, index) && !run.walls.includes(index))) &&
    adjacentSteps(run.game, run.player).includes(index)
  )
    return { type: 'interact', index }

  return { type: run.game.cells[index]?.visibility === 'revealed' ? 'move' : 'reveal', index }
}

/** Calculate action costs before animation; blocked destinations never move or advance the turn. */
export function tacticalPlan(run: Expedition, action: ExpeditionAction): TacticalPlan {
  const encounter = run.encounter
  if (!encounter || run.phase !== 'boss')
    return { path: [], cost: 0, allowed: false, reason: 'inactive' }
  if (action.type === 'meal') {
    const allowed = canDine(run, action.dish)
    return { allowed, path: [], cost: 0, reason: allowed ? 'ready' : 'used' }
  }
  if (encounter.kind === 'keelcrab') return keelcrabPlan(run, action)

  let path: readonly number[] = []
  let cost = 1
  let reason: TacticalReason = 'ready'

  switch (action.type) {
    case 'anchor':
      if (encounter.kind !== 'tide') reason = 'inactive'
      else if (encounter.anchors.length >= 2 || encounter.anchors.includes(action.index))
        reason = 'used'
      else if (
        run.walls.includes(action.index) ||
        run.game.cells[action.index]?.visibility !== 'revealed' ||
        run.confirmedMines.includes(action.index)
      )
        reason = 'path'
      else if (
        run.player !== action.index &&
        !adjacentSteps(run.game, run.player).includes(action.index)
      )
        reason = 'adjacent'
      break
    case 'move':
    case 'reveal': {
      const route =
        action.type === 'move' ? walkingPath(run, action.index) : approachPath(run, action.index)
      if (!route || (route.length === 1 && action.type === 'move')) reason = 'path'
      else {
        path = route
        cost = route.length - 1 + Number(action.type === 'reveal')
        if (action.type === 'move') cost = walkingPointCost(run, route.length - 1)
      }

      break
    }
    case 'attune':
    case 'mark-crystal': {
      if (encounter.kind !== 'matrix') {
        reason = 'inactive'
        break
      }

      const region = activeRegion({ ...run, encounter })
      if (!Number.isInteger(action.index) || !region.indices.includes(action.index))
        reason = 'matrix-region'
      else if (
        encounter.exposed ||
        encounter.collected.includes(action.index) ||
        encounter.empty.includes(action.index)
      )
        reason = 'used'
      else if (run.walls.includes(action.index) || run.confirmedMines.includes(action.index))
        reason = 'matrix-ground'
      else if (action.type === 'attune') {
        if (
          run.game.cells[action.index]?.visibility !== 'revealed' ||
          run.game.cells[action.index]?.mine
        )
          reason = 'matrix-ground'
        else if (
          run.player !== action.index &&
          !adjacentSteps(run.game, run.player).includes(action.index)
        )
          reason = 'adjacent'
      }

      if (action.type === 'mark-crystal') cost = 0

      break
    }
    case 'sonar':
      if (!canUseExpeditionSonar(run, action.index)) reason = 'used'
      break
    case 'attack':
      cost = 2
      if (encounter.kind === 'tide') {
        if (encounter.health <= tideHealthFloor({ ...run, encounter })) reason = 'tide-phase'
        else if (!encounter.exposed) reason = 'tide-shield'
        else if (!adjacentSteps(run.game, run.player).includes(encounter.boss)) reason = 'adjacent'
        break
      }
      if (encounter.kind === 'matrix') {
        if (encounter.health <= matrixHealthFloor({ ...run, encounter })) reason = 'matrix-phase'
        else if (!encounter.exposed) reason = 'matrix-shield'
        else if (!adjacentSteps(run.game, run.player).includes(encounter.boss)) reason = 'adjacent'
        break
      }
      if (
        encounter.kind === 'echo' &&
        encounter.phase < 3 &&
        encounter.health <= Math.ceil((encounter.maxHealth * (3 - encounter.phase)) / 3)
      ) {
        reason = 'echo-phase'
        break
      }
      if (encounter.kind === 'echo' && encounter.exposedUntil < encounter.turn) {
        reason = 'echo-shell'
        break
      }
      if (encounter.kind === 'clock' && !encounter.hourglasses.some((glass) => glass.used))
        reason = 'clock-seal'
      else if (encounter.kind === 'magnetic' && encounter.exposedUntil < encounter.turn)
        reason = 'magnet-armor'
      else if (encounter.kind === 'mirror' && encounter[encounter.active].health === 0)
        reason = 'used'
      else if (
        encounter.kind === 'mirror' &&
        encounter[oppositeMirror(encounter.active)].seal.active
      )
        reason = 'mirror-seal'
      else if (
        encounter.kind === 'mirror' &&
        encounter[oppositeMirror(encounter.active)].health > 0 &&
        encounter.lastStruck === encounter.active
      )
        reason = 'reflection'
      else if (encounter.kind === 'bastion' && encounter.pylons.some((pylon) => pylon.active))
        reason = 'armor'
      else if (encounter.kind === 'bastion' && encounter.exposedUntil < encounter.turn)
        reason = 'window'
      else if (encounter.kind === 'brood' && encounter.nests.length === 3) reason = 'nests'
      else if (!adjacentSteps(run.game, run.player).includes(encounter.boss)) reason = 'adjacent'
      break
    case 'interact': {
      if (encounter.kind === 'matrix' || encounter.kind === 'tide') {
        reason = 'inactive'
        break
      }

      if (encounter.kind === 'echo') {
        const candidates = echoCandidates(run)
        if (candidates.length !== 1 || candidates[0] !== action.index) reason = 'echo-locate'
        else if (!adjacentSteps(run.game, run.player).includes(action.index)) reason = 'adjacent'
        else if (encounter.exposedUntil >= encounter.turn) reason = 'used'

        break
      }

      if (encounter.kind === 'clock') {
        if (
          !encounter.hourglasses.some((glass) => glass.index === action.index && !glass.used) ||
          !encounter.spells.some((spell) => !spell.redirected)
        )
          reason = 'used'
        else if (run.game.cells[action.index]?.visibility !== 'revealed') reason = 'path'
        else if (
          run.player !== action.index &&
          !adjacentSteps(run.game, run.player).includes(action.index)
        )
          reason = 'adjacent'
        break
      }

      const core = encounter.kind === 'bastion' && action.index === encounter.boss
      if (encounter.kind === 'magnetic') {
        const anchor = encounter.anchors.find((entry) => entry.index === action.index)
        if (!anchor || action.index === encounter.boss) reason = 'used'
        else if (encounter.forecast.kind === 'charge' || encounter.exposedUntil >= encounter.turn)
          reason = 'magnet-busy'
        else if (run.game.cells[action.index]?.visibility !== 'revealed') reason = 'path'
        else if (
          run.player !== action.index &&
          !adjacentSteps(run.game, run.player).includes(action.index)
        )
          reason = 'adjacent'
        else if (
          !anchor.calibrated &&
          neighbors(run.game.config, action.index).filter(
            (index) => run.game.cells[index]?.visibility === 'flagged',
          ).length !== run.game.cells[action.index]?.adjacent
        )
          reason = 'flags'
        else if (!magneticLurePath({ ...run, encounter }, action.index)) reason = 'magnet-route'

        break
      }

      const objective =
        encounter.kind === 'bastion'
          ? encounter.pylons.some((pylon) => pylon.index === action.index && pylon.active)
          : encounter.kind === 'brood'
            ? encounter.nests.includes(action.index)
            : encounter[encounter.active].seal.active &&
              encounter[encounter.active].seal.index === action.index
      if (core) {
        if (encounter.pylons.some((pylon) => pylon.active)) reason = 'armor'
        else if (encounter.exposedUntil >= encounter.turn) reason = 'used'
        else if (!adjacentSteps(run.game, run.player).includes(action.index)) reason = 'adjacent'
        break
      }

      if (objective) {
        if (run.game.cells[action.index]?.visibility !== 'revealed') reason = 'path'
        else if (
          run.player !== action.index &&
          !adjacentSteps(run.game, run.player).includes(action.index)
        )
          reason = 'adjacent'
        else if (
          neighbors(run.game.config, action.index).filter(
            (index) => run.game.cells[index]?.visibility === 'flagged',
          ).length !== run.game.cells[action.index]?.adjacent
        )
          reason = 'flags'
        break
      }

      if (encounter.kind === 'brood') {
        if (!occupied(run, action.index) || run.walls.includes(action.index)) reason = 'used'
        else if (!adjacentSteps(run.game, run.player).includes(action.index)) reason = 'adjacent'
        break
      }

      reason = 'used'
      break
    }
    case 'brace':
      if (encounter.braced) reason = 'used'
      break
    case 'shift':
      if (encounter.kind !== 'mirror') reason = 'inactive'
      break
    case 'flag':
    case 'mark-safe':
    case 'chord':
    case 'end-turn':
    case 'retreat':
      cost = 0
      break
    case 'descend':
    case 'relic':
      reason = 'inactive'
      break
  }

  if (reason === 'ready' && cost > encounter.points) reason = 'points'

  return { path, cost, allowed: reason === 'ready', reason }
}
