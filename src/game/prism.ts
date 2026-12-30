import type { Prism, Beam } from '../types/prism.js'
import type { Expedition } from '../types/variants.js'
import { width, height, index } from './wild-country.js'
import { randomIndex } from './engine.js'

/** A collimated ray quits on the frame, a cliff or a closed cell. Mirrors reflect it ninety degrees. */
export function illuminate(p: Prism, mask: number, pass: (i: number) => boolean): Beam {
  const light = new Map<number, number>(),
    hit = new Set<number>(),
    visited = new Set<number>()
  const rays = [[p.source, p.direction] as const]
  if (!pass(p.source)) return { light, hit, solved: false }
  for (const [at, d] of rays) {
    if (visited.has(4 * at + d)) continue
    visited.add(4 * at + d)
    const next = at + [-p.width, 1, p.width, -1][d]!
    if (
      next < 0 ||
      next >= p.width * p.height ||
      Math.abs((at % p.width) - (next % p.width)) > 1 ||
      !pass(next)
    )
      continue
    light.set(at, (light.get(at) ?? 0) | (1 << d))
    light.set(next, (light.get(next) ?? 0) | (1 << (d ^ 2)))
    if (p.sockets.includes(next)) {
      hit.add(next)
      continue
    }
    if (next === p.source) continue
    const j = p.mirrors.indexOf(next)
    if (j >= 0) rays.push([next, d ^ (mask & (1 << j) ? 3 : 1)])
    else if (p.forks.includes(next)) {
      rays.push([next, (d + 1) % 4], [next, (d + 3) % 4])
    } else rays.push([next, d])
  }
  return { light, hit, solved: hit.size === p.sockets.length }
}

/** Vary each route, including a split across two different paths. The start never points at a goal. */
export const windShrines: readonly Prism[] = [
  // Eagle lookout. Bend around the nest.
  {
    width,
    height,
    source: index(87, 129),
    direction: 1,
    mirrors: [index(89, 129), index(89, 128), index(95, 128), index(95, 133)],
    sockets: [index(93, 133)],
    forks: [],
    initial: 10,
  },
  // Southern deck of the twin furnaces. Two flames must reach the south side together.
  {
    width,
    height,
    source: index(190, 156),
    direction: 0,
    mirrors: [index(189, 154), index(194, 154), index(189, 156), index(194, 156)],
    forks: [index(190, 154)],
    sockets: [index(188, 156), index(195, 156)],
    initial: 5,
  },
  // Turn upwind to light the two poles behind the kites.
  {
    width,
    height,
    source: index(23, 41),
    direction: 0,
    mirrors: [index(23, 38), index(21, 38), index(19, 36), index(19, 39), index(23, 36)],
    forks: [index(21, 36)],
    sockets: [index(20, 39), index(23, 34)],
    initial: 20,
  },
]
/** Outdoor rays stay on their own ledge and cannot illuminate the far side of the world. */
export function sunlight(p: Prism, mask: number, pass: (i: number) => boolean = () => true): Beam {
  const pins = [p.source, ...p.mirrors, ...p.sockets, ...p.forks]
  const xs = pins.map((i) => i % width),
    zs = pins.map((i) => Math.floor(i / width))
  const x0 = Math.min(...xs),
    x1 = Math.max(...xs),
    z0 = Math.min(...zs),
    z1 = Math.max(...zs)
  return illuminate(
    p,
    mask,
    (i) =>
      pass(i) &&
      i % width >= x0 &&
      i % width <= x1 &&
      Math.floor(i / width) >= z0 &&
      Math.floor(i / width) <= z1,
  )
}
/** The atlas can expose a dial only when the actual mount is reached. */
export function windSite(i: number): number {
  return windShrines.findIndex((p) => p.mirrors.includes(i))
}
/** Each observation post has a separate, optional way to put the telescope back in service. */
export const ridge: readonly Prism[] = [
  {
    width: 11,
    height: 9,
    source: 79,
    direction: 1,
    mirrors: [84, 62, 64],
    sockets: [86],
    forks: [],
    initial: 3,
  },
  {
    width: 11,
    height: 13,
    source: 78,
    direction: 1,
    mirrors: [84, 62, 60, 71],
    sockets: [68],
    forks: [],
    initial: 9,
  },
  {
    width: 13,
    height: 12,
    source: 79,
    direction: 1,
    mirrors: [68, 70, 83, 94],
    sockets: [84, 96],
    forks: [81],
    initial: 1,
  },
]
/** Derive a solvable reflected path on a seeded safe area. Ordinary escapes never require this bonus. */
export function placePrism(run: Expedition): Prism | undefined {
  if (run.departure.campaign === 'ridge-observatory-v1') return ridge[run.floor - 1]
  if (
    !run.departure.recollection ||
    run.power ||
    run.circuits ||
    run.current ||
    run.causeway ||
    run.pressure ||
    run.rail ||
    run.convoy ||
    run.encounter
  )
    return
  const { width: w, height: h } = run.game.config,
    next = randomIndex(run.departure.seed ^ Math.imul(0xa721, run.floor))
  /** Never take the place of an exit, mine, wall or treasure. */
  const clear = (i: number): boolean =>
    !!run.game.cells[i] &&
    !run.walls.includes(i) &&
    !run.game.cells[i]!.mine &&
    i !== run.exit &&
    i !== run.entrance &&
    !run.treasures.includes(i)
  for (let trial = 0; trial < 80; trial++) {
    const x = next(w - 3),
      y = next(h - 2),
      origin = y * w + x
    const dx = next(2) ? 1 : -1,
      dy = next(2) ? w : -w
    const s = origin + (dx < 0 ? 3 : 0) + (dy < 0 ? 2 * w : 0)
    const path = [s, s + dx, s + dx + dy, s + dx + 2 * dy, s + 2 * dx + 2 * dy, s + 3 * dx + 2 * dy]
    if (!path.every(clear)) continue
    return {
      width: w,
      height: h,
      source: s,
      direction: dx === 1 ? 1 : 3,
      mirrors: [path[1]!, path[3]!],
      sockets: [path[5]!],
      forks: [],
      initial: next(2) ? 1 : 2,
    }
  }
  return
}
/** Read only visible floor state when tracing the light. */
export function starlight(run: Expedition, p: Prism): Beam {
  return illuminate(
    p,
    run.mirrorMask ?? p.initial,
    (i) => run.game.cells[i]?.visibility === 'revealed' && !run.walls.includes(i),
  )
}
