import { storyPath, storyTeachingTarget } from '../game/story.js'
import type { StoryViewState } from '../types/story.js'
import type { FieldFrame, FieldTile } from '../types/field.js'

/** Derive public 3D terrain from the same board and translated controls used by keyboard players. */
export function storyField(state: StoryViewState, root: HTMLElement): FieldFrame {
  const { board, player, run } = state
  const { width, height } = board.game.config
  const buttons = new Map<number, HTMLElement>()
  for (const b of root.querySelectorAll<HTMLElement>('[data-story-cell]'))
    buttons.set(Number(b.dataset['storyCell']), b)
  const tiles = board.game.cells.map((cell, i): FieldTile => {
    const tile = { i, x: i % width, z: Math.floor(i / width) }
    if (board.scene.water?.includes(i)) return { ...tile, kind: 'water', number: 0 }
    if (board.walls.includes(i)) {
      const gate = board.scene.mechanisms?.some((m) => m.gate === i)
      return { ...tile, kind: 'rock', number: 0, icon: gate ? 'barrier' : 'tree' }
    }
    if (cell.visibility === 'flagged')
      return {
        ...tile,
        kind: 'flag',
        number: 0,
        ...(run?.triggered.includes(i) ? { mark: 'triggered' } : {}),
      }
    const b = buttons.get(i)
    const scope = b?.classList.contains('is-scope') ?? false
    if (cell.visibility !== 'revealed')
      return { ...tile, kind: 'closed', number: 0, scope, frontier: !!storyPath(board, player, i) }
    const bridge = board.scene.bridge?.includes(i)
    const special = b?.dataset['fieldIcon']
    const title = special === 'treasure' ? undefined : b?.dataset['fieldTitle']
    return {
      ...tile,
      kind: bridge ? 'bridge' : 'open',
      number: cell.adjacent,
      scope,
      ...(bridge ? { bridge: { vertical: false } } : {}),
      ...(special ? { icon: special, ...(title ? { title } : {}) } : {}),
    }
  })
  return {
    id: board.scene.id,
    width,
    height,
    tiles,
    player,
    lesson: run
      ? storyTeachingTarget(run)
      : board.scene.id === 'camp' && !state.progress.completed.includes('meet-guide')
        ? 51
        : null,
  }
}
