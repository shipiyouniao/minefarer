import { riverSurveyPath } from './pressure.js'
import { adjacentSteps } from './variant-board.js'
import { occupied } from './dungeon-occupancy.js'
import { walkingNeighbors } from './mobility-skills.js'
import type { Game } from '../types/game.js'
import type { Expedition } from '../types/variants.js'

/** Find the entrance's full safe component before any terrain or treasure is published. */
export function connectedFloor(game: Game, entrance: number): Set<number> {
  const connected = new Set<number>([entrance])
  const queue = [entrance]

  for (let cursor = 0; cursor < queue.length; cursor++) {
    const index = queue[cursor]
    if (index === undefined) continue

    for (const neighbor of adjacentSteps(game, index)) {
      if (!connected.has(neighbor) && game.cells[neighbor]?.mine === false) {
        connected.add(neighbor)
        queue.push(neighbor)
      }
    }
  }

  return connected
}

/** Breadth-first search uses only revealed walkable cells, never hidden mine knowledge. */
export function walkingPath(run: Expedition, destination: number): number[] | null {
  if (!Number.isInteger(destination) || occupied(run, destination)) return null

  const target = run.game.cells[destination]
  if (!target || target.visibility !== 'revealed' || target.mine) return null

  return walkingRoutes(run, destination)(destination)
}

/** One search serves all bridgeheads or approach squares. Stop early for a single walk. */
export function walkingRoutes(
  run: Expedition,
  stop?: number,
): (destination: number) => number[] | null {
  const parent = new Map<number, number>([[run.player, run.player]])
  const queue = [run.player]

  for (let cursor = 0; cursor < queue.length; cursor++) {
    const index = queue[cursor]
    if (index === undefined) continue

    if (index === stop) break

    for (const neighbor of walkingNeighbors(run, index)) {
      const cell = run.game.cells[neighbor]
      if (
        !parent.has(neighbor) &&
        !occupied(run, neighbor) &&
        cell?.visibility === 'revealed' &&
        !cell.mine
      ) {
        parent.set(neighbor, index)
        queue.push(neighbor)
      }
    }
  }

  return (destination) => {
    if (!parent.has(destination)) return null
    const cell = run.game.cells[destination]
    if (
      destination === run.player &&
      (occupied(run, destination) || cell?.visibility !== 'revealed' || cell.mine)
    )
      return null

    const path = [destination]
    let cursor = destination
    while (cursor !== run.player) {
      const previous = parent.get(cursor)
      if (previous === undefined) return null

      path.push(previous)
      cursor = previous
    }

    return path.reverse()
  }
}

/** Plan a direct walk or the shortest approach to a covered frontier cell. */
export function approachPath(run: Expedition, destination: number): number[] | null {
  if ((run.phase !== 'exploring' && run.phase !== 'boss') || occupied(run, destination)) return null

  const cell = run.game.cells[destination]
  if (!cell || cell.visibility === 'flagged') return null

  if (cell.visibility === 'revealed') return walkingPath(run, destination)
  if (run.pressure?.water.includes(destination)) return riverSurveyPath(run, destination)

  let best: number[] | null = null

  const route = walkingRoutes(run)
  for (const neighbor of adjacentSteps(run.game, destination)) {
    const path = route(neighbor)
    if (path && (!best || path.length < best.length)) best = path
  }

  return best
}
