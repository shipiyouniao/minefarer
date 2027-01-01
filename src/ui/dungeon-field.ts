import { starlight } from '../game/prism.js'
import { projectLight } from './sunlight.js'
import { atlasRegionForFloor } from '../game/atlas-regions.js'
import { battleProjection, tacticalTile } from './battle-field.js'
import { routesForField, transportTile } from './transport-field.js'
import { causewaySpans } from '../game/causeway.js'
import type { Expedition } from '../types/variants.js'
import type { FieldFrame, FieldTile } from '../types/field.js'
import type { Language } from '../types/localization.js'
import { variantCopy } from './variant-copy.js'
import { message } from '../i18n.js'

/** Only consume the public annotations of each cell. Even the animation layer never sees a hidden clue. */
export function dungeonField(
  run: Expedition,
  board: HTMLElement,
  l: Language,
  plans: readonly number[] = [],
  selected = 0,
  shot = false,
): FieldFrame {
  const { width, height } = run.game.config
  const t = variantCopy(l)
  const battle = battleProjection(run, board, shot)
  let lesson: number | null = null
  const tiles: FieldTile[] = []
  const spans = run.causeway ? causewaySpans(run) : []
  const crossings = new Map<number, number>()
  for (const span of spans)
    for (const i of span.water) if (!crossings.get(i)) crossings.set(i, span.from)
  const landings = new Set(spans.map((s) => s.to))
  for (const node of board.querySelectorAll<HTMLElement>('[data-side="a"] [data-cell]')) {
    const i = Number(node.dataset['cell'])
    const flags = node.classList
    const x = i % width,
      z = Math.floor(i / width)
    const open = node.dataset['state'] === 'revealed',
      flag = node.dataset['state'] === 'flagged'
    const locked = node.dataset['exitState'] === 'closed'
    const number =
      open && !flags.contains('echo-obscured') ? Number(node.dataset['number'] ?? 0) : 0
    if (flags.contains('campaign-lesson-target')) lesson = i
    const mark =
      flags.contains('triggered-mine') || flags.contains('mine')
        ? 'triggered'
        : flags.contains('confirmed-mine')
          ? 'mine'
          : flags.contains('surveyed-safe')
            ? 'safe'
            : flags.contains('suspected-safe')
              ? 'note'
              : undefined
    let label = node.querySelector('.power-label')?.textContent?.trim()
    // Recollection strips can start on any row and may travel vertically.
    if (!label && run.departure.campaign !== 'waterwheel-v1')
      label = node.querySelector('.current-arrow')?.textContent?.trim()
    let icon = '',
      title = ''
    const wall = flags.contains('wall-cell')
    if (node.dataset['exitState']) {
      icon = locked ? 'seal' : 'exit'
      title = locked ? message(l, 'exit.closed') : message(l, 'exit.open')
    } else if (flags.contains('signal-relay')) {
      icon = flags.contains('signal-off') ? 'spent' : 'relay'
    } else if (flags.contains('signal-gate')) {
      icon = flags.contains('signal-released') ? 'arch' : 'barrier'
    } else if (flags.contains('signal-record')) {
      icon = 'record'
    } else if (node.dataset['powerKind']) {
      icon = flags.contains('power-door')
        ? flags.contains('power-live')
          ? 'arch'
          : 'barrier'
        : flags.contains('power-junction')
          ? 'switch'
          : flags.contains('power-recorded')
            ? 'spent'
            : 'receiver'
    } else if (wall) icon = run.departure.campaign === 'waterwheel-v1' ? '' : 'masonry'
    else if (run.treasures.includes(i) && !run.collected.includes(i)) {
      icon = 'treasure'
      title = t.treasure
    } else if (i === run.entrance) {
      icon = 'doorstep'
      title = t.entrance
    }
    if (flags.contains('mobility-anchor')) label = '⚓'
    if (flags.contains('mobility-rift')) label = '◉'
    if (flags.contains('mobility-landing')) label = '◇'
    if (flags.contains('signal-rescue')) icon = 'nia'
    const tag = node.title.trim() || title
    const tint = flags.contains('current-moving')
      ? open
        ? '#f5ddac'
        : '#916546'
      : flags.contains('current-held')
        ? open
          ? '#c7e7da'
          : '#276d78'
        : undefined
    const tile: FieldTile = {
      i,
      x,
      z,
      kind:
        run.departure.campaign === 'waterwheel-v1' && wall && !node.dataset['powerKind']
          ? 'water'
          : wall
            ? 'rock'
            : flag || mark === 'mine'
              ? 'flag'
              : open
                ? 'open'
                : 'closed',
      number,
      ...(icon ? { icon } : {}),
      ...(mark ? { mark } : {}),
      ...(tint ? { tint } : {}),
      ...(label ? { label } : {}),
      ...(tag ? { tip: tag } : {}),
      ...(flags.contains('power-live') || flags.contains('signal-ready') ? { lit: true } : {}),
      ...(flags.contains('frontier') ? { frontier: true } : {}),
    }
    tiles[i] = tacticalTile(
      run,
      transportTile(run, tile, node, l, landings.has(i), crossings.get(i)),
      node,
    )
  }
  let hint: FieldFrame['hint']
  if (run.phase === 'exploring' && run.prism) {
    projectLight(
      tiles,
      run.prism,
      run.mirrorMask ?? run.prism.initial,
      starlight(run, run.prism),
      l,
    )
    const mirror = run.prism.mirrors.find((i) => tiles[i]?.icon === 'reflector')
    if (
      !run.aligned &&
      (run.mirrorMask ?? run.prism.initial) === run.prism.initial &&
      mirror !== undefined &&
      lesson === null
    )
      hint = { key: 'mirror-floor', tile: mirror, text: message(l, 'field.sunNote') }
    // Keyboard players inspect the same public mirrors, including when WebGL is unavailable.
    for (const tile of tiles) {
      if (!tile || tile.kind !== 'open' || tile.rays === undefined) continue
      const node = board.querySelector<HTMLElement>(`[data-side="a"] [data-cell="${tile.i}"]`)
      if (!node) continue
      if (tile.rays) node.classList.add('sunlit')
      const symbol =
        tile.icon === 'sun'
          ? '☀'
          : tile.icon === 'reflector'
            ? tile.heading
              ? '╲'
              : '╱'
            : tile.icon === 'splitter'
              ? '△'
              : tile.icon === 'amber'
                ? tile.lit
                  ? '◆'
                  : '◇'
                : ''
      if (!symbol || !tile.tip) continue
      const text = tile.tip + ' ' + symbol
      node.title = [node.title, text].filter(Boolean).join(' · ')
      node.setAttribute(
        'aria-label',
        [node.getAttribute('aria-label'), text].filter(Boolean).join(', '),
      )
      const glyph = document.createElement('span')
      glyph.className = 'sun-object'
      glyph.setAttribute('aria-hidden', 'true')
      glyph.textContent = symbol
      node.append(glyph)
    }
  }
  return {
    ...(hint ? { hint } : {}),
    ...routesForField(run, board, plans, selected),
    ...(run.departure.campaign === 'waterwheel-v1'
      ? { river: 'mill' as const }
      : run.departure.campaign === 'white-sail-v1'
        ? { river: 'light' as const }
        : {}),
    ...(run.causeway?.lane ? { mill: true } : {}),
    dungeon: true,
    region: atlasRegionForFloor(run),
    ...(battle ? { battle } : {}),
    id: [
      run.departure.campaign ?? 'memory',
      run.floor,
      run.encounter?.kind ?? 'paths',
      width,
      height,
    ].join('/'),
    width,
    height,
    tiles,
    player: run.convoy?.boats[selected]?.position ?? run.player,
    lesson,
  }
}
