import type { Expedition } from '../types/variants.js'
import type { FieldFrame, FieldTile } from '../types/field.js'
import type { Language } from '../types/localization.js'
import { message } from '../i18n.js'
import { planConvoy } from '../game/convoy.js'
import { riverRoutes } from '../game/pressure.js'

const colors = ['#1986df', '#e86521', '#12966c', '#8d58df']
/** Encode terrain using only charted routes, exposed hazards and visible control states. */
export function transportTile(
  run: Expedition,
  tile: FieldTile,
  node: HTMLElement,
  l: Language,
  landing: boolean,
  crossing: boolean,
): FieldTile {
  const i = tile.i,
    flags = node.classList
  if (run.causeway) {
    const bare = { i, x: tile.x, z: tile.z }
    if (flags.contains('causeway-bridge'))
      return {
        ...bare,
        kind: 'bridge',
        number: tile.number,
        bridge: { vertical: node.dataset['bridgeAxis'] === 'vertical' },
        tip: message(l, 'causeway.bridge'),
      }
    if (flags.contains('causeway-water'))
      return {
        ...bare,
        kind: 'water',
        number: 0,
        ...(crossing ? { cue: flags.contains('causeway-preview') ? 'selected' : 'span' } : {}),
        tip: message(l, 'causeway.water'),
      }
    const loose = node.querySelector('.causeway-loose')
    return {
      ...tile,
      ...(loose
        ? {
            loose: Number(loose.textContent),
            label: loose.textContent ?? '',
            tip:
              loose.textContent === '2'
                ? message(l, 'causeway.short')
                : message(l, 'causeway.long'),
          }
        : {}),
      ...(landing
        ? {
            cue: flags.contains('causeway-selected') ? 'selected' : 'landing',
            tip: message(l, 'causeway.target'),
          }
        : {}),
    }
  }
  if (run.rail) {
    const rail = run.rail
    const station = rail.stations.find((s) => s.index === i)
    const turn = rail.turnouts.find((r) => r.index === i)
    const track = rail.tracks.find((r) => r.index === i)
    const icon =
      rail.drive === i
        ? 'drive'
        : rail.reverse === i
          ? 'reverse'
          : turn
            ? 'switch'
            : station?.kind === 'passenger' && !station.visited
              ? 'resident'
              : station
                ? 'plate'
                : undefined
    const label =
      rail.drive === i
        ? '→'
        : rail.reverse === i
          ? '↶'
          : node.querySelector('.rail-landmark small,.rail-branch')?.textContent
    return {
      ...tile,
      ...(icon ? { icon } : {}),
      ...(label ? { label } : {}),
      ...(track ? { track: track.neighbors, forecast: flags.contains('rail-forecast') } : {}),
      ...(station?.visited || turn?.selected ? { lit: true } : {}),
    }
  }
  if (run.convoy) {
    const { ports, boats } = run.convoy,
      goal = boats.findIndex((b) => b.destination === i),
      port = ports.indexOf(i)
    const bare = { i, x: tile.x, z: tile.z, number: 0 }
    if (port !== -1)
      return {
        ...bare,
        kind: 'open',
        dock: true,
        icon: 'port',
        tint: goal < 0 ? '#bd874a' : colors[goal]!,
        tip: node.getAttribute('aria-label') ?? '',
        label:
          String.fromCharCode(65 + port) + (goal < 0 ? '' : ' ◆' + String.fromCharCode(65 + goal)),
        ...(flags.contains('convoy-focus') ? { scope: true } : {}),
      }
    if (flags.contains('convoy-water')) return { ...bare, kind: 'water' }
    return { ...bare, kind: 'rock', icon: node.querySelector('.convoy-tree') ? 'tree' : 'bank' }
  }
  if (run.pressure && flags.contains('pressure-water')) {
    const dock = flags.contains('river-landing'),
      can = flags.contains('river-surveyable'),
      open = tile.kind === 'open'
    const cue = flags.contains('river-plan-blocked')
      ? 'blocked'
      : flags.contains('river-plan-unknown')
        ? 'unknown'
        : flags.contains('river-planned')
          ? 'selected'
          : can
            ? 'survey'
            : undefined
    const flow = run.pressure.currents[i],
      label = node.querySelector('.river-berth-label')?.textContent
    return {
      ...tile,
      dock,
      tip: node.getAttribute('aria-label') ?? '',
      frontier: can,
      tint: dock ? '#ca8e53' : open ? '#98daf0' : can ? '#107f9a' : '#283f62',
      ...(label ? { label } : {}),
      ...(cue ? { cue } : {}),
      ...(flow ? { flow } : {}),
    }
  }
  return tile
}

/** Vessel positions, destinations and paths never convey the contents of a covered tile. */
export function routesForField(
  run: Expedition,
  board: HTMLElement,
  plans: readonly number[],
  selected: number,
): Partial<FieldFrame> {
  if (run.convoy) {
    const plan = planConvoy(run.convoy, plans)
    return {
      convoy: true,
      fleet: run.convoy.boats.map((boat, i) => ({
        index: boat.position,
        caption: String.fromCharCode(65 + i) + (boat.arrived ? ' ✓' : ''),
        color: colors[i]!,
        parked: boat.arrived,
      })),
      lines: plan.voyages.map((voyage, i) => ({ path: voyage.path, color: colors[i]! })),
      ...(plan.collision !== null ? { collision: plan.collision } : {}),
      player: run.convoy.boats[selected]!.position,
    }
  }
  if (run.pressure) {
    const r = run.pressure
    const selectedRoute = riverRoutes(run).find((route) =>
      board.querySelector('[data-cell="' + route.launch + '"].river-planned'),
    )
    return {
      fleet: [{ index: r.boat, color: '#1b6e84' }],
      onboard: r.boat === run.player,
      lines: [
        { path: r.line, color: '#90521d' },
        ...(selectedRoute ? [{ path: selectedRoute.path, color: '#ffdf67' }] : []),
      ],
    }
  }
  if (run.rail)
    return {
      fleet: [
        {
          index: run.rail.cart,
          cart: true,
          rider: !!board.querySelector('[data-rail-vehicle] .rail-toma'),
          color: '#8a5032',
        },
      ],
    }
  return {}
}
