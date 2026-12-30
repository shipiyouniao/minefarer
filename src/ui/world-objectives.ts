import type { Objective } from '../types/field.js'
import type { StoryTask, StoryViewState } from '../types/story.js'
import type { Passage } from '../types/countryside.js'
import { orderedStoryTasks, storyTaskCategory } from '../game/story-quests.js'
import { storyTaskLocation } from '../game/story-task-location.js'
import { globalCell, Countryside } from '../game/countryside.js'
import { width } from '../game/wild-country.js'
import { directions } from '../game/trail.js'
import { storyTaskName } from './story-quests.js'
import { message } from '../i18n.js'
import type { Language } from '../types/localization.js'

/** Resolve one objective to an actual person, control or trailhead. */
function targetCell(state: StoryViewState, id: StoryTask, land: Countryside): number | null {
  const { board, progress, run } = state
  const here = board.scene.id
  const facts = progress.facts ?? []
  const to =
    id === 'lost-satchel' && facts.includes('satchel-secured')
      ? 'camp'
      : storyTaskLocation(progress, id)
  const control = board.scene.mechanisms?.find((m) => !run?.operated.includes(m.index))
  if (id === 'survey-road' && facts.includes('lift-discovered'))
    return here === 'camp' ? 51 : board.entrance
  if (id === 'repair-lift' && control) return control.index
  if (to !== here) {
    const leg =
      directions(land, here, to, progress)[0] ??
      (id === 'repair-lift' ? directions(land, here, 'quarry-yard', progress)[0] : undefined)
    if (leg) return leg.start
    if (here === 'awakening' || (here === 'trail' && to === 'camp')) return board.exit
    if (here === 'camp' && !progress.mapOwned) return 51
    return null
  }
  switch (id) {
    case 'settle-reed-camp':
      return facts.includes('reed-camp-settled') ? 49 : 71
    case 'investigate-ferry':
      return 50
    case 'investigate-pressure':
      return 85
    case 'cross-causeway':
      return 45
    case 'silence-wreck':
      return 118
    case 'rescue-toma':
      return 25
    case 'meet-guide':
      return 51
    case 'survey-ridge':
      return 86
    case 'find-beacon':
      return 81
    case 'lost-satchel':
      return board.treasure
    case 'repair-lift':
      return here === 'quarry-machine' ? board.treasure : board.exit
    default:
      return board.exit
  }
}

/** Keep both quest categories visible when the next step is the same doorway. */
export function bearings(
  state: StoryViewState,
  land: Countryside,
  roads: readonly Passage[] = [],
): Objective[] {
  const list: Objective[] = []
  const p = state.progress
  for (const id of orderedStoryTasks(p)) {
    if (p.completed.includes(id) || !p.pinned?.includes(id)) continue
    const cell = targetCell(state, id, land)
    if (cell === null || state.board.walls.includes(cell)) continue
    let i = globalCell(state.board.scene, cell)
    const road = roads.find((r) => r.start === cell)
    const at = p.trail?.position ?? globalCell(state.board.scene, state.player)
    if (road && (p.trail?.position != null || state.player === cell)) {
      /** Place the marker a short walk ahead, never back on the old district boundary. */
      const distance = (n: number) =>
        Math.hypot((n % width) - (at % width), Math.floor(n / width) - Math.floor(at / width))
      const nearest = road.path.reduce((a, b) => (distance(a) < distance(b) ? a : b))
      const next = road.path
        .slice(road.path.indexOf(nearest), road.path.indexOf(nearest) + 8)
        .reverse()
        .find((n) => !land.cells[n]?.place)
      if (next !== undefined) i = next
    }
    const main = storyTaskCategory(id) === 'main'
    if (!list.some((x) => x.i === i && x.main === main))
      list.push({
        i,
        main,
        name: storyTaskName(state.language, id),
      })
  }
  return list
}

/** Tell the player why a particular crossing is closed and where to go next. */
export function roadReason(l: Language, r: Passage): string {
  if (r.from === 'camp' && r.to === 'north-road') return message(l, 'field.danger')
  if (r.to === 'quarry-yard') return message(l, 'field.mineRoad')
  if (r.to === 'tower-landing') return message(l, 'field.lift')
  if (r.to === 'northwest-bridge' || r.to === 'blockade-pass' || r.to === 'camp')
    return message(l, 'field.line')
  if (r.to === 'reed-camp') return message(l, 'field.pass')
  if (r.oneWay) return message(l, 'field.haul')
  if (r.from === 'awakening' || r.from === 'trail') return message(l, 'field.closed')
  return message(l, 'field.water')
}
