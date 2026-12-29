import {
  createExpedition,
  actExpedition,
  resolveExpedition,
  reachableCells,
  frontierCells,
} from '../../.native/app/game/expedition.js'
import { walkingPath, approachPath } from '../../.native/app/game/dungeon-path.js'
import {
  causewaySpans,
  causewayWater,
  causewayPickupPath,
  heldCausewayPlank,
} from '../../.native/app/game/causeway.js'
import { causewayLayout } from '../../.native/app/game/causeway-layout.js'
import { secondaryBoardAction } from '../../.native/app/ui/board-actions.js'
import { professionSkillAvailability } from '../../.native/app/game/profession-skills.js'

export const titles = ['断开的栈道', '宽水口', '河洲之间']
export const markGlyph = { safe: '●', note: '✓', triggered: '✹', mine: '!' }
export const clamp = (n, min, max) => Math.max(min, Math.min(max, n))
export const directionAngle = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b))

/** Positive camera yaw puts the camera east of the player, looking west. */
export function stepIndex(index, width, height, key, yaw) {
  const cardinal = { KeyW: 0, KeyD: 1, KeyS: 2, KeyA: 3 }[key]
  if (cardinal === undefined) return null
  const dir = (((cardinal - Math.round(yaw / (Math.PI / 2))) % 4) + 4) % 4
  const x = (index % width) + [0, 1, 0, -1][dir],
    z = Math.floor(index / width) + [-1, 0, 1, 0][dir]
  return x >= 0 && x < width && z >= 0 && z < height ? z * width + x : null
}

/** Project the XZ plane onto a rotating chart, with north initially up. */
export function onChart(x, z, yaw) {
  return [x * Math.cos(yaw) - z * Math.sin(yaw), x * Math.sin(yaw) + z * Math.cos(yaw)]
}

/** Isolated practice floor. The preview never opens the player's storage repository. */
export function start(floor = 1) {
  const run = createExpedition({
    title: null,
    seed: 0,
    profession: 'explorer',
    difficulty: 'relaxed',
    equipment: ['probe', 'scanner'],
    archive: false,
    training: [],
    battleRelics: false,
    packs: [],
    campaign: 'broken-causeway-v1',
  })
  if (floor === 1) return run
  const chart = causewayLayout(floor)
  return { ...run, ...chart, player: chart.entrance, travelled: [chart.entrance], floor }
}

/** All three views consume the same public information. Hidden cells expose no numbers. */
export function survey(run) {
  const { width, height } = run.game.config,
    { water, rocks, planks } = run.causeway
  const wet = new Set(water),
    borders = new Set(rocks)
  const frontier = frontierCells(run),
    known = reachableCells(run),
    deck = new Map()
  planks.forEach(({ position: p }, board) => {
    if (p.kind === 'laid')
      for (const index of causewayWater(p.from, p.to, width))
        deck.set(index, { board, vertical: p.from % width === p.to % width })
  })
  const tiles = run.game.cells.map((c, i) => {
    const bridge = deck.get(i)
    const kind = borders.has(i)
      ? 'rock'
      : bridge
        ? 'bridge'
        : wet.has(i)
          ? 'water'
          : c.visibility === 'revealed'
            ? 'open'
            : c.visibility === 'flagged'
              ? 'flag'
              : 'closed'
    const mark = run.triggeredMines.includes(i)
      ? 'triggered'
      : run.confirmedMines.includes(i)
        ? 'mine'
        : run.surveyedCells.includes(i) && kind === 'closed'
          ? 'safe'
          : run.game.safeMarks.includes(i)
            ? 'note'
            : null
    const icon =
      i === run.exit
        ? 'exit'
        : run.treasures.includes(i) && !run.collected.includes(i)
          ? 'treasure'
          : null
    return {
      i,
      x: i % width,
      z: Math.floor(i / width),
      kind,
      mark,
      icon,
      bridge,
      number: mark !== 'triggered' && (kind === 'open' || bridge) ? c.adjacent : null,
      frontier: frontier.has(i),
      accessible: known.has(i),
      loose: planks.findIndex(({ position: p }) => p.kind === 'shore' && p.index === i),
    }
  })
  const skillStatus = professionSkillAvailability(run)
  return {
    width,
    height,
    tiles,
    player: run.player,
    held: heldCausewayPlank(run),
    pickups: planks.map((_, i) => causewayPickupPath(run, i)),
    skill: skillStatus === 'ready',
    skillStatus,
    spans: causewaySpans(run),
  }
}

/** Resolve object actions from public, reachable tiles. An explicit tool takes precedence. */
export function objectChoices(view, index, mode) {
  const tile = view.tiles[index]
  if (!tile || (mode !== 'bridge' && mode !== 'explore')) return []
  const options = []
  if (mode === 'bridge') {
    const spans = view.spans.filter((s) => s.to === index)
    for (const { from, to, approach, water } of spans) {
      const side =
        from === to - view.width * (water.length + 1)
          ? '北'
          : from === to + view.width * (water.length + 1)
            ? '南'
            : from < to
              ? '西'
              : '东'
      options.push({
        label: spans.length === 1 ? '架桥' : '从' + side + '岸架桥',
        action: { type: 'bridge', from, to },
        path: approach,
        water,
      })
    }
  }
  const board = tile.bridge?.board ?? tile.loose
  if (board >= 0 && view.pickups[board]) {
    const name = board === 0 ? '短桥板' : '长桥板'
    const verb = tile.bridge ? '收回' : view.held < 0 ? '拿起' : '换拿'
    options.push({
      label: verb + name,
      action: { type: 'bridge-pick', board },
      path: view.pickups[board],
    })
    if (
      mode === 'explore' &&
      tile.accessible &&
      index !== view.player &&
      (tile.bridge || tile.icon)
    ) {
      const label =
        tile.icon === 'treasure' ? '拾取宝箱' : tile.icon === 'exit' ? '进入出口' : '走到这里'
      options.push({ label, action: { type: 'move', index } })
    }
  }
  return options
}

/** Direction keys never auto-reveal. A left click explicitly consents to probing the frontier. */
export function intent(run, view, index, mode) {
  const t = view.tiles[index]
  if (!t || t.kind === 'rock' || t.kind === 'water') return null
  if (mode === 'probe') return { type: 'probe', index }
  if (mode === 'sweep') return { type: 'sweep', row: t.z }
  if (mode === 'flag') {
    const type = secondaryBoardAction(run.game, index)
    return type ? { type, index } : null
  }
  if (mode === 'walk') return t.accessible ? { type: 'move', index } : null
  if (t.accessible) return { type: 'move', index }
  if (t.frontier) return { type: 'reveal', index }
  return null
}

function route(run, action, next) {
  if (action.type === 'bridge') return walkingPath(run, action.from)
  if (action.type === 'bridge-pick') return causewayPickupPath(run, action.board)
  if (action.type !== 'move' && action.type !== 'reveal') return []
  // A mine stops us on the adjacent safe tile. Only a safe reveal takes the final step.
  const path = approachPath(run, action.index)
  return path && path.at(-1) !== next.player ? [...path, next.player] : path
}

/** Plan immutable arrivals. Only the last one commits the result of the original intent. */
export function transition(run, action) {
  if (!action) return null
  const legs = []
  const next = resolveExpedition(run, action, (before, index, after) => {
    legs.push({ path: route(before, { type: 'reveal', index }, after), next: after })
  })
  if (next === run) return null
  if (!legs.length) legs.push({ path: route(run, action, next) || [], next })
  // Batch reactions (such as sonar recharge) apply once, after the last reveal.
  legs.at(-1).next = next
  const arrivals = []
  let before = run
  for (const leg of legs) {
    const { path } = leg
    let start = 0
    for (let j = 1; j < path.length - 1; j++) {
      const index = path[j]
      if (!leg.next.collected.includes(index) || before.collected.includes(index)) continue
      // A chest along the route must disappear when crossed. Use a preview of the
      // walk prefix, never feed extra move intents into the authoritative result.
      const pickup = actExpedition(before, { type: 'move', index })
      arrivals.push({ path: path.slice(start, j + 1), next: pickup })
      start = j
    }
    let snapshot = leg.next
    if (snapshot !== next) {
      // A chord provisionally marks all candidates. Don't reveal future targets as notes.
      const safeMarks = snapshot.game.safeMarks.filter((i) => run.game.safeMarks.includes(i))
      snapshot = { ...snapshot, game: { ...snapshot.game, safeMarks } }
    }
    arrivals.push({ path: path.slice(start), next: snapshot })
    before = snapshot
  }
  return { next, arrivals }
}
