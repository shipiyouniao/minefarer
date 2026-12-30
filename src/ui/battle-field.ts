import { signatureMove } from '../game/guardian-tempo.js'
import type { Expedition } from '../types/variants.js'
import type { FieldTile, BattleProjection } from '../types/field.js'
import { activeRegion } from '../game/matrix-logic.js'
import { magneticProjection } from '../game/magnetic-field.js'

/** Use only public landmarks. The identity of the true echo and hidden crystal locations stay private. */
export function battleProjection(
  run: Expedition,
  board: HTMLElement,
  shot: boolean,
): BattleProjection | undefined {
  const e = run.encounter
  if (!e) return undefined
  const magnet = e.kind === 'magnetic' ? magneticProjection({ ...run, encounter: e }) : null
  const moves =
    e.kind === 'magnetic' && e.forecast.kind === 'charge' ? e.forecast.path : magnet?.path
  const region =
    e.kind === 'matrix' && !e.exposed && board.querySelector('.matrix-observation:not([hidden])')
      ? activeRegion({ ...run, encounter: e })
      : null
  const damage = e.kind === 'keelcrab' ? e.resolution : null
  const health = e.kind === 'mirror' ? e[e.active].health : e.health
  const phase = e.kind === 'mirror' ? e.active : undefined
  return {
    kind: e.kind,
    special: signatureMove(e),
    actors: e.kind === 'echo' ? e.bodies : [e.boss],
    health,
    ...(phase ? { phase } : {}),
    turn: e.turn,
    points: e.points,
    event: e.event,
    life: run.health,
    maxLife: run.maxHealth,
    braced: e.braced,
    shot: shot ? (run.phase === 'boss' ? 'arrival' : 'victory') : null,
    ...(moves ? { path: moves } : {}),
    ...(region
      ? { grid: { indices: region.indices, rows: region.rows, columns: region.columns } }
      : {}),
    ...(damage ? { counter: damage.counter, hit: damage.hit } : {}),
    ...(e.kind === 'clock' ? { afterimage: e.echo.index, echoDamage: e.echo.damage } : {}),
    ...(e.kind === 'magnetic' && e.resolution
      ? {
          charge: e.resolution.bossPath,
          drag: e.resolution.playerPath,
          burst: e.resolution.blastCells,
        }
      : {}),
    ...(e.kind === 'matrix' && e.lastAttuned !== null ? { crystal: e.lastAttuned } : {}),
    ...(e.kind === 'brood' ? { orders: e.orders.map((o) => [o.from, o.to] as const) } : {}),
    exposed:
      e.kind === 'bastion' || e.kind === 'magnetic' || e.kind === 'echo'
        ? e.exposedUntil >= e.turn
        : e.kind === 'matrix' || e.kind === 'tide'
          ? e.exposed
          : e.kind === 'mirror'
            ? !e[e.active === 'dawn' ? 'dusk' : 'dawn'].seal.active
            : e.kind === 'keelcrab'
              ? e.charged
              : e.kind === 'clock'
                ? e.recoveryUntil >= e.turn
                : e.nests.length === 0,
  }
}

/** The fallback and 3D view share the same attack preview, notes, cooldowns and interaction coordinates. */
export function tacticalTile(run: Expedition, t: FieldTile, el: HTMLElement): FieldTile {
  const e = run.encounter
  if (!e) return t
  const i = t.i,
    c = el.classList
  const actor = c.contains('boss-cell')
  const danger = c.contains('tactical-danger') || c.contains('magnetic-blast-warning')
  let icon = actor ? 'boss' : t.icon
  let label = t.label
  let tint = t.tint
  let scope = t.scope
  let lit = t.lit
  const mark = el.querySelector<HTMLElement>('.magnetic-arrow')
  const axis = mark?.style.getPropertyValue('--magnetic-angle')
  const arrow =
    axis === '0deg'
      ? 'east'
      : axis === '180deg'
        ? 'west'
        : axis === '-90deg'
          ? 'north'
          : axis === '90deg'
            ? 'south'
            : undefined
  if (c.contains('echo-obscured')) label = '≈'
  if (c.contains('echo-body')) {
    label =
      (el.querySelector('.echo-body-label')?.textContent ?? '') +
      (c.contains('echo-excluded') ? ' ×' : c.contains('echo-located') ? ' ✓' : '')
    lit = c.contains('echo-located')
  }
  if (e.kind === 'bastion' && c.contains('pylon-cell')) {
    const p = e.pylons.find((s) => s.index === i)
    icon = p?.active ? 'relay' : 'spent'
    lit = c.contains('mechanism-blue')
    if (c.contains('mechanism-amber')) label = '↓'
    if (lit) label = '◇'
  }
  if (c.contains('mirror-seal')) icon = c.contains('mirror-inert') ? 'spent' : 'sigil'
  if (c.contains('clock-hourglass')) icon = c.contains('clock-used') ? 'spent' : 'hourglass'
  if (c.contains('clock-mark'))
    label = [...el.querySelectorAll('.clock-countdowns b')].map((n) => n.textContent).join('·')
  if (c.contains('tide-core')) icon = 'whirlpool'
  if (c.contains('tide-fixed')) tint = t.kind === 'open' ? '#a6ead7' : '#19847c'
  if (el.querySelector('.tide-anchor-marker')) label = '⚓'
  if (c.contains('matrix-region-cell')) scope = true
  if (c.contains('matrix-collected-cell')) icon = 'crystal'
  if (c.contains('matrix-empty-cell')) label = '×'
  if (c.contains('matrix-crystal-note')) label = '◇'
  if (c.contains('magnetic-anchor'))
    icon = c.contains('magnetic-calibrated') ? 'grounded' : 'magnet'
  if (c.contains('magnetic-crater')) tint = '#a48373'
  if (c.contains('magnetic-landing')) label = '◎'
  if (c.contains('magnetic-grounded')) label = '⊥'
  if (c.contains('nest-cell')) icon = c.contains('nest-destroyed') ? 'spent' : 'nest'
  if (e.kind === 'brood') {
    const egg = e.eggs.find((g) => g.index === i)
    if (egg) {
      icon = 'egg'
      label = String(egg.turns)
    }
    if (e.webs.includes(i)) icon = 'web'
    if (e.hatchlings.includes(i)) icon = 'spider'
  }
  if (c.contains('keelcrab-weak')) label = '✦'
  if (c.contains('keelcrab-island') && !actor) icon = 'bank'
  return {
    ...t,
    ...(actor ? { kind: 'open' as const, number: 0 } : {}),
    ...(lit ? { lit } : {}),
    ...(icon ? { icon } : {}),
    ...(scope ? { scope } : {}),
    ...(tint ? { tint } : {}),
    ...(label ? { label } : {}),
    ...(danger ? { danger } : {}),
    ...(arrow ? { flow: arrow } : {}),
    ...(icon || label || danger ? { tip: el.title || el.getAttribute('aria-label') || '' } : {}),
  }
}
