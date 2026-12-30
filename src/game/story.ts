import { neighbors } from './engine.js'
import { clueIsolated } from './clue-isolation.js'
import { adjacentSteps } from './variant-board.js'
import { PROLOGUE_SCENES, STORY_SCENES } from './story-content.js'
import type {
  StoryAction,
  StoryBoard,
  StoryLessonStep,
  StoryRun,
  StoryScene,
} from '../types/story.js'

/** Derive numbers from an explicit map; artwork and scripting never supply clue values. */
export function buildStoryBoard(scene: StoryScene, operated: readonly number[] = []): StoryBoard {
  const width = scene.rows[0]?.length ?? 0
  const symbols = scene.rows.join('')
  if (!width || scene.rows.some((row) => row.length !== width) || !/^[#*.oSET]+$/.test(symbols))
    throw new Error('Invalid authored scene: ' + scene.id)

  const entrance = symbols.indexOf('S')
  const exit = symbols.indexOf('E')
  if (entrance < 0 || exit < 0) throw new Error('Scene requires an entrance and exit')

  const mechanisms = scene.mechanisms ?? []
  const gates = mechanisms
    .filter((control) => !operated.includes(control.index))
    .map((control) => control.gate)
  if (
    mechanisms.some((control) => symbols[control.index] !== 'o' || symbols[control.gate] !== 'o') ||
    new Set(mechanisms.flatMap((control) => [control.index, control.gate])).size !==
      mechanisms.length * 2
  )
    throw new Error('Invalid authored mechanism: ' + scene.id)

  const config = {
    width,
    height: scene.rows.length,
    mines: [...symbols].filter((s) => s === '*').length,
  }

  return {
    scene,
    entrance,
    exit,
    treasure: symbols.includes('T') ? symbols.indexOf('T') : null,
    walls: [...symbols].flatMap((s, index) => (s === '#' || gates.includes(index) ? [index] : [])),
    game: {
      config,
      seed: 0,
      firstClick: entrance,
      phase: 'playing',
      safeMarks: [],
      exploded: null,
      cells: [...symbols].map((s, index) => ({
        mine: s === '*',
        adjacent: neighbors(config, index).filter((n) => symbols[n] === '*').length,
        visibility: s === '.' || s === '*' ? 'hidden' : 'revealed',
      })),
    },
  }
}

/** A departure starts at the first authored scene; retries do not regenerate terrain. */
export function createStoryRun(floor = 0, health = 3, rescuedSupplies = false): StoryRun {
  const scene = STORY_SCENES[floor]
  if (!scene) throw new RangeError('Missing prologue scene')

  const board = buildStoryBoard(scene)

  return {
    floor,
    operated: [],
    board,
    player: board.entrance,
    health,
    rescuedSupplies,
    inspected: false,
    practicedFlag: false,
    practicedReveal: false,
    collected: false,
    triggered: [],
    phase: 'exploring',
  }
}

/** Search only public, revealed ground; covered destinations may be approached but never crossed. */
export function storyPath(board: StoryBoard, player: number, target: number): number[] | null {
  const destination = board.game.cells[target]
  if (
    !Number.isInteger(target) ||
    !destination ||
    board.walls.includes(target) ||
    destination.visibility === 'flagged'
  )
    return null

  const parents = new Map<number, number>([[player, player]])
  const queue = [player]
  const covered = destination.visibility === 'hidden'
  let end: number | null = null
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const index = queue[cursor]!
    if (
      (!covered && index === target) ||
      (covered && adjacentSteps(board.game, index).includes(target))
    ) {
      end = index
      break
    }

    for (const next of adjacentSteps(board.game, index)) {
      const cell = board.game.cells[next]!
      if (
        !parents.has(next) &&
        !board.walls.includes(next) &&
        cell.visibility === 'revealed' &&
        !cell.mine
      ) {
        parents.set(next, index)
        queue.push(next)
      }
    }
  }

  if (end === null) return null

  const path = [end]
  while (path[0] !== player) path.unshift(parents.get(path[0]!)!)

  return path
}

/** Recognize demonstrated marking and safe opening even when clue inspection was skipped. */
export function storyLessonComplete(run: StoryRun): boolean {
  if (run.floor === 0) return run.practicedFlag && run.practicedReveal
  return run.floor !== 1 || run.practicedReveal
}

/** Derive the next practice from gameplay so reloads and early actions never reset the guide. */
export function storyTeachingStep(run: StoryRun): StoryLessonStep | null {
  if (run.floor !== 0 || run.phase !== 'exploring' || run.visited?.some((scene) => scene.floor > 0))
    return null

  if (!run.practicedFlag) return run.inspected ? 'flag' : 'inspect'

  return run.practicedReveal ? 'travel' : 'open'
}

/** Keep the tile highlight and its floating instruction on the same teaching step. */
export function storyTeachingTarget(run: StoryRun): number | null {
  switch (storyTeachingStep(run)) {
    case 'inspect':
      return run.board.scene.clue
    case 'flag':
      return run.board.scene.teachingMine
    case 'open':
      return run.board.scene.safeClue
    case 'travel':
      return run.board.exit
    case null:
      return null
  }
}

/** Reveal connected zero ground and its numbered boundary without leaking through walls. */
function revealStoryGround(board: StoryBoard, target: number): StoryBoard {
  const cells = [...board.game.cells]
  const queue = [target]
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const index = queue[cursor]!
    const cell = cells[index]!
    if (board.walls.includes(index) || cell.visibility !== 'hidden' || cell.mine) continue

    cells[index] = { ...cell, visibility: 'revealed' }
    if (cell.adjacent === 0) queue.push(...neighbors(board.game.config, index))
  }

  return { ...board, game: { ...board.game, cells } }
}

/** Open the active scene's share of a zero clue centered on the outdoor path.
 * Leave both the stored foothold and the player's outdoor coordinate untouched. */
export function revealBorder(run: StoryRun, locals: readonly number[]): StoryRun {
  if (run.phase !== 'exploring' || !locals.length) return run
  let board = run.board
  for (const i of locals) {
    const cell = board.game.cells[i]
    if (cell?.visibility === 'hidden' && !cell.mine && !board.walls.includes(i))
      board = revealStoryGround(board, i)
  }
  if (board === run.board) return run
  const safe = board.scene.teachingSafe
  return {
    ...run,
    board,
    practicedReveal:
      run.practicedReveal || (safe !== null && board.game.cells[safe]?.visibility === 'revealed'),
  }
}

/** Apply physical exploration, recoverable damage, teaching and explicit scene transitions. */
export function actStory(run: StoryRun, action: StoryAction): StoryRun {
  if (action.type === 'return') {
    if (run.floor > 3) return run

    if (run.phase === 'arrived') return { ...run, phase: 'exploring' }

    if (run.phase !== 'exploring' || run.floor === 0 || run.player !== run.board.entrance)
      return run

    if (run.board.scene.id === 'north-road') return { ...run, phase: 'arrived' }

    return travelStory(run, run.floor - 1, true)
  }

  if (action.type === 'retry')
    return run.phase === 'fallen'
      ? {
          ...createStoryRun(run.floor, 3, run.rescuedSupplies),
          operated: run.operated,
          board: buildStoryBoard(run.board.scene, run.operated),
          collected: run.collected,
          visited: run.visited ?? [],
        }
      : run

  if (run.phase !== 'exploring') return run

  if (action.type === 'continue') {
    if (run.floor >= 3) return run

    if (run.player !== run.board.exit || !storyLessonComplete(run)) return run

    return run.floor === PROLOGUE_SCENES.length - 1
      ? { ...run, phase: 'arrived' }
      : travelStory(run, run.floor + 1, false)
  }

  const cell = run.board.game.cells[action.index]
  if (!Number.isInteger(action.index) || !cell || run.board.walls.includes(action.index)) return run

  if (action.type === 'operate') {
    const control = run.board.scene.mechanisms?.find((entry) => entry.index === action.index)
    if (
      !control ||
      run.operated.includes(control.index) ||
      !clueIsolated(run.board, control.index) ||
      !storyPath(run.board, run.player, control.index)
    )
      return run

    return {
      ...run,
      player: control.index,
      operated: [...run.operated, control.index],
      board: { ...run.board, walls: run.board.walls.filter((index) => index !== control.gate) },
    }
  }

  if (action.type === 'chord') {
    const around = neighbors(run.board.game.config, action.index).filter(
      (index) => !run.board.walls.includes(index),
    )
    if (
      cell.visibility !== 'revealed' ||
      around.filter((index) => run.board.game.cells[index]!.visibility === 'flagged').length !==
        cell.adjacent ||
      !around.some((index) => run.board.game.cells[index]!.visibility === 'hidden') ||
      !storyPath(run.board, run.player, action.index)
    )
      return run
    // Approach the clue, then open its neighbors without walking onto pickups or exits.

    let board = run.board
    let health = run.health
    const triggered = [...run.triggered]
    for (const index of around) {
      const target = board.game.cells[index]!
      if (target.visibility !== 'hidden' || !health) continue

      if (target.mine) {
        health--
        triggered.push(index)
        board = {
          ...board,
          game: {
            ...board.game,
            cells: board.game.cells.map((entry, at) =>
              at === index ? { ...entry, visibility: 'flagged' } : entry,
            ),
          },
        }
      } else board = revealStoryGround(board, index)
    }

    const safe = board.scene.teachingSafe

    return {
      ...run,
      board,
      health,
      triggered,
      player: action.index,
      phase: health ? 'exploring' : 'fallen',
      practicedReveal:
        run.practicedReveal || (safe !== null && board.game.cells[safe]?.visibility === 'revealed'),
    }
  }

  if (action.type === 'inspect') {
    if (run.inspected || cell.visibility !== 'revealed' || action.index !== run.board.scene.clue)
      return run
    return { ...run, inspected: true }
  }

  if (action.type === 'flag') {
    if (cell.visibility === 'revealed' || run.triggered.includes(action.index)) return run
    return {
      ...run,
      practicedFlag:
        run.practicedFlag ||
        (action.index === run.board.scene.teachingMine && cell.visibility === 'hidden'),
      board: {
        ...run.board,
        game: {
          ...run.board.game,
          cells: run.board.game.cells.map((c, index) =>
            index === action.index
              ? { ...c, visibility: c.visibility === 'flagged' ? 'hidden' : 'flagged' }
              : c,
          ),
        },
      },
    }
  }

  const path = storyPath(run.board, run.player, action.index)
  if (!path) return run

  if (cell.visibility === 'hidden' && cell.mine) {
    const health = Math.max(0, run.health - 1)
    return {
      ...run,
      health,
      player: path.at(-1)!,
      phase: health ? 'exploring' : 'fallen',
      practicedFlag: run.practicedFlag || action.index === run.board.scene.teachingMine,
      triggered: [...run.triggered, action.index],
      board: {
        ...run.board,
        game: {
          ...run.board.game,
          cells: run.board.game.cells.map((c, index) =>
            index === action.index ? { ...c, visibility: 'flagged' } : c,
          ),
        },
      },
    }
  }

  if (action.index === run.player && cell.visibility === 'revealed') return run

  const board =
    cell.visibility === 'hidden' ? revealStoryGround(run.board, action.index) : run.board
  const teachingSafe = board.scene.teachingSafe

  return {
    ...run,
    player: action.index,
    board,
    practicedReveal:
      run.practicedReveal ||
      (teachingSafe !== null && board.game.cells[teachingSafe]?.visibility === 'revealed'),
    collected: run.collected || action.index === run.board.treasure,
  }
}

/** Return through the same doorway while retaining each scene's clues, marks and pickups. */
function travelStory(run: StoryRun, floor: number, backwards: boolean): StoryRun {
  const { visited = [], ...snapshot } = run
  const next = visited.find((scene) => scene.floor === floor) ?? createStoryRun(floor, run.health)

  return {
    ...next,
    health: run.health,
    rescuedSupplies: run.rescuedSupplies || run.collected,
    phase: 'exploring',
    player: backwards ? next.board.exit : next.board.entrance,
    visited: [
      ...visited.filter((scene) => scene.floor !== run.floor && scene.floor !== floor),
      snapshot,
    ],
  }
}

/** Old camp saves discarded their journals; reopen the completed prologue as surveyed terrain. */
export function legacyStoryRoute(collected: boolean): StoryRun {
  const scenes = PROLOGUE_SCENES.map((_scene, floor) => {
    const run = createStoryRun(floor, 3, collected)
    return {
      ...run,
      inspected: true,
      practicedFlag: true,
      practicedReveal: true,
      collected: floor === 1 && collected,
      board: {
        ...run.board,
        game: {
          ...run.board.game,
          cells: run.board.game.cells.map((cell) => ({
            ...cell,
            visibility: cell.mine ? ('flagged' as const) : ('revealed' as const),
          })),
        },
      },
    }
  })
  const last = scenes[scenes.length - 1]!

  return { ...last, player: last.board.exit, phase: 'arrived', visited: scenes.slice(0, -1) }
}
