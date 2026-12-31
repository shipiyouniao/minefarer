import {
  connected,
  chasm,
  ledges,
  ladders,
  highBridge,
  shelfHeight,
  stairs,
} from './escarpments.js'
import { landmarks as waymarks } from './waymarks.js'
import { cityLots, terrace } from './towns.js'
import { isRegionalCamp } from './regional-camps.js'
import { buildStoryBoard } from './story.js'
import { STORY_ATLAS_SCENES } from './story-atlas.js'
import { ATLAS_ROUTES } from './atlas-catalog.js'
import { NORTHWEST_PORTALS } from './northwest-world.js'
import { atlasDestination } from './atlas-connections.js'
import {
  width,
  height,
  index,
  hash,
  wilderness,
  river,
  groundTone,
  relief,
  layout,
  garden,
} from './wild-country.js'
import type { TerrainCell, Site, PlaceId, Passage } from '../types/countryside.js'
import type { StoryProgress, StoryScene } from '../types/story.js'

/** All authored cells, including the two camps, have stable world coordinates. */
export function globalCell(scene: StoryScene, local: number): number {
  const [x, z] = layout[scene.id],
    w = scene.rows[0]!.length
  return index(x + (local % w) - (w >> 1), z + Math.floor(local / w) - (scene.rows.length >> 1))
}

/** Survey roads against the same district boundaries used to announce arrivals. */
export function inDistrict(i: number, area: PlaceId, town?: PlaceId): boolean {
  if (town) return town === area
  const [x, z] = layout[area]
  return (
    ((i % width) - x) ** 2 + (Math.floor(i / width) - z) ** 2 <= (isRegionalCamp(area) ? 144 : 81)
  )
}

/** Return the physical pad on this side of an atlas link, including the one-way haul track. */
function door(scene: StoryScene, to: PlaceId): number {
  const portal = NORTHWEST_PORTALS.find((p) => p.scene === scene.id && p.destination === to)
  if (portal) return portal.index
  const empty: StoryProgress = {
    arrived: false,
    completed: [],
    claimed: [],
    campPosition: 31,
    journal: null,
  }
  const target = STORY_ATLAS_SCENES.findIndex((s) => s.id === to)
  if (scene.id === 'north-road' && to === 'quarry-machine') return buildStoryBoard(scene).exit
  const n = Array.from(scene.rows.join('')).findIndex(
    (_, i) => atlasDestination(scene, i, empty) === target,
  )
  if (n < 0) throw Error('Missing story gate ' + scene.id + ' ' + to)
  return n
}

/** Cardinal movement never wraps at the edge of the world. */
export function steps(i: number): number[] {
  const result: number[] = []
  if (i % width) result.push(i - 1)
  if (i % width < width - 1) result.push(i + 1)
  if (i >= width) result.push(i - width)
  if (i < width * (height - 1)) result.push(i + width)
  return result.filter((n) => connected(i, n))
}

/** A breadth-first search accepts only terrain supplied by the caller. */
export function hike(
  start: number,
  end: number,
  allowed: (i: number) => boolean,
  beside = false,
): number[] | null {
  const queue = [start],
    prev = new Map<number, number>([[start, start]])
  for (const i of queue) {
    const near = steps(i)
    if (i === end || (beside && near.includes(end))) {
      const path = [i]
      while (path[0] !== start) path.unshift(prev.get(path[0]!)!)
      return path
    }
    for (const n of near)
      if (!prev.has(n) && allowed(n)) {
        prev.set(n, i)
        queue.push(n)
      }
  }
  return null
}

/** Small optional puzzles on the ground between chapters, never required for the critical path. */
function landmarks(): Site[] {
  const quarry = new Set<number>()
  for (let z = 146; z <= 150; z++) for (let x = 169; x <= 175; x++) quarry.add(index(x, z))
  return [
    {
      id: 'lights',
      center: index(124, 153),
      reward: index(124, 154),
      stations: [
        index(124, 150),
        index(127, 152),
        index(126, 155),
        index(122, 155),
        index(121, 152),
      ],
      deck: [],
      claims: new Set(),
    },
    {
      id: 'ferry',
      center: index(64, 37),
      reward: index(66, 39),
      stations: [index(64, 35), index(64, 39)],
      deck: [index(64, 36), index(64, 37), index(64, 38)],
      claims: new Set(),
    },
    {
      id: 'quarry',
      center: index(172, 148),
      reward: index(176, 148),
      stations: [],
      deck: [],
      claims: quarry,
    },
  ]
}

/** Generate the shared outdoor terrain once per session. Authored boards own their own deductions. */
export class Countryside {
  readonly lots = cityLots()
  readonly cells: TerrainCell[] = []
  readonly water = new Set<number>()
  readonly passages: Passage[] = []
  readonly sites = landmarks()
  readonly mines = new Set<number>()
  readonly covered = new Set<number>()
  readonly protected = new Set<number>()
  readonly nearby = new Map<number, number>()
  readonly authored = new Set<number>()
  readonly scenery = new Set<number>()
  readonly detours = new Set<number>()
  readonly caches = new Map<number, import('../types/countryside.js').Sight>()

  /** Survey the verges before seeding any outdoor hazards, so every allowed journey has a safe route. */
  constructor() {
    for (const scene of STORY_ATLAS_SCENES) {
      const marks = scene.rows.join('')
      for (let j = 0; j < marks.length; j++) {
        const i = globalCell(scene, j)
        this.authored.add(i)
        if (scene.water?.includes(j)) {
          this.water.add(i)
          continue
        }
        if (marks[j] === '#') {
          // Only the outer padding merges into the meadow. Interior walls stay solid.
          const w = scene.rows[0]!.length
          const rim = j < w || j >= marks.length - w || j % w === 0 || j % w === w - 1
          if (rim && !river(i % width, Math.floor(i / width))) {
            this.cells[i] = this.ground(i)
            this.protected.add(i)
          } else if (rim) this.water.add(i)
          else this.scenery.add(i)
          continue
        }
        this.cells[i] = { ...this.ground(i), place: scene.id, local: j }
        if (marks[j] === '*') this.mines.add(i)
        if (marks[j] === '.' || scene.mechanisms?.some((m) => m.gate === j)) this.scenery.add(i)
        for (const k of this.around(i)) this.protected.add(k)
      }
    }
    for (let i = 0; i < width * height; i++) {
      if (this.authored.has(i)) continue
      const x = i % width,
        z = Math.floor(i / width),
        land = wilderness(x, z)
      if (land) this.cells[i] = { ...this.ground(i), ...land }
      else if (river(x, z)) this.water.add(i)
    }
    for (const [i, plot] of this.lots) {
      if (this.cells[i]?.place || (this.water.has(i) && this.authored.has(i))) continue
      this.water.delete(i)
      this.cells[i] = { ...this.ground(i), plot }
      this.protected.add(i)
      for (const k of this.around(i)) this.protected.add(k)
      if (plot.blocked || plot.shop || plot.garden !== undefined) this.scenery.add(i)
    }
    for (const i of chasm) {
      this.scenery.add(i)
      delete this.cells[i]
    }
    for (const i of highBridge) {
      this.cells[i] = { ...this.ground(i), bridge: { vertical: true } }
      this.protected.add(i)
    }
    for (const i of ledges) {
      if (chasm.has(i) || highBridge.has(i)) continue
      const face = stairs.get(i)
      this.cells[i] = {
        ...this.ground(i),
        tint: face ? '#cfac83' : shelfHeight(i) > 2 ? '#d7a667' : '#c1bc76',
      }
      if (face || ladders.has(i)) this.protected.add(i)
    }
    for (const i of ladders) {
      this.cells[i + width] = this.ground(i + width)
      this.protected.add(i + width)
    }
    // Keep both ends of every stair lane walkable before scattering obstacles and hazards.
    for (const [i, face] of stairs) {
      for (const direction of [face, -face]) {
        if (stairs.has(i + direction)) continue
        for (const depth of [1, 2]) {
          const n = i + direction * depth
          if (
            this.authored.has(n) ||
            this.lots.has(n) ||
            chasm.has(n) ||
            this.water.has(n) ||
            !connected(n, n - direction)
          )
            break
          if (!this.cells[n]) {
            this.cells[n] = this.ground(n)
            this.protected.add(n)
          }
        }
      }
    }
    for (const site of this.sites) this.prepare(site)
    for (const s of waymarks) {
      for (const dx of s.kind === 'viaduct' ? [-8, -4, 0, 4, 8] : [0]) {
        const i = index(s.x + dx, s.z)
        this.scenery.add(i)
        delete this.cells[i]
        this.water.delete(i)
      }
    }
    for (const link of ATLAS_ROUTES) {
      const from = STORY_ATLAS_SCENES.find((s) => s.id === link.from)!,
        to = STORY_ATLAS_SCENES.find((s) => s.id === link.to)!
      const start = door(from, to.id),
        end = door(to, from.id)
      const path = this.survey(globalCell(from, start), globalCell(to, end))
      this.passages.push({ from: from.id, to: to.id, start, end, path, oneWay: !!link.oneWay })
      if (!link.oneWay)
        this.passages.push({
          from: to.id,
          to: from.id,
          start: end,
          end: start,
          path: [...path].reverse(),
          oneWay: false,
        })
    }
    for (const s of this.sites) {
      const p = s.id === 'lights' ? 'camp' : s.id === 'ferry' ? 'old-ferry' : 'quarry-passage'
      const road = this.passages.find((r) => r.from === p)!
      this.survey(
        road.path[0]!,
        s.id === 'ferry' ? index(64, 43) : s.id === 'quarry' ? index(176, 148) : s.center,
      )
    }
    this.layByways()
    for (const t of this.cells) {
      if (!t || t.place || t.site || t.bridge || this.protected.has(t.i)) continue
      const { x, z, i } = t
      if (
        Math.sin(x * 0.47 + z * 0.21) +
          Math.cos(z * 0.54 - x * 0.2) +
          Math.sin(z * 0.19 + x * 0.23) * 0.67 >
        0.26
      ) {
        this.covered.add(i)
        if (hash(x, z, 21) < 0.17) this.mines.add(i)
      }
    }
    // Ease every terrace into bridge decks, water and town floors. The same heights
    // are used for sight lines, hit tests, walking, creatures and tile annotations.
    const levels = new Float32Array(width * height)
    const queue: number[] = []
    for (const t of this.cells)
      if (t) {
        if (!t.site && !t.place && !ledges.has(t.i) && !ladders.has(t.i - width))
          levels[t.i] = Math.max(terrace(t.x, t.z), t.plot || t.bridge ? 0 : relief(t.x, t.z))
        if (levels[t.i]! < 1.55) queue.push(t.i)
      }
    for (const i of queue)
      for (const n of steps(i)) {
        if (levels[n]! > levels[i]! + 0.381) {
          levels[n] = levels[i]! + 0.38
          queue.push(n)
        }
      }
    for (const t of this.cells)
      if (t) {
        const rise = levels[t.i]! + shelfHeight(t.i)
        if (rise) this.cells[t.i] = { ...t, rise }
      }
    for (const i of this.mines)
      for (const n of this.around(i)) this.nearby.set(n, (this.nearby.get(n) ?? 0) + 1)
  }

  /** Weave two approaches to each side clearing. Keep the original story roads and town plots intact. */
  private layByways(): void {
    const highways = new Set(this.passages.flatMap((route) => route.path))
    for (const s of waymarks) {
      /** Order sites by walking distance on the grid before surveying each branch. */
      const distance = (i: number) =>
        Math.abs((i % width) - s.x) + Math.abs(Math.floor(i / width) - s.z)
      const available = this.cells.filter(
        (t) =>
          t &&
          !t.place &&
          !t.site &&
          !t.bridge &&
          !t.plot &&
          !this.authored.has(t.i) &&
          !garden(t.i) &&
          !highways.has(t.i) &&
          !this.caches.has(t.i) &&
          distance(t.i) <= 5,
      )
      const cache = available.sort((a, b) => distance(a.i) - distance(b.i))[0]?.i
      if (cache === undefined) throw Error('No clearing for ' + s.kind)
      const roads = this.passages
        .filter((r) => r.from === s.area && !r.oneWay)
        .flatMap((p) => p.path)
        .filter((n) => !this.cells[n]?.place && !this.scenery.has(n))
        .sort((a, b) => distance(a) - distance(b))
      const entry = roads[0]!
      const exit =
        roads.find(
          (n) =>
            Math.abs((n % width) - (entry % width)) +
              Math.abs(Math.floor(n / width) - Math.floor(entry / width)) >=
            8,
        ) ?? roads.at(-1)!
      this.caches.set(cache, s)
      const turn = available.find(
        (t) =>
          distance(t.i) >= 4 &&
          Math.abs(t.x - (entry % width)) + Math.abs(t.z - Math.floor(entry / width)) >
            distance(entry),
      )?.i
      const legs = [entry, cache, ...(turn ? [turn] : []), exit]
      for (let k = 1; k < legs.length; k++) {
        const a = legs[k - 1]!,
          b = legs[k]!
        if (a === b) continue
        for (const n of this.survey(a, b)) if (!highways.has(n)) this.detours.add(n)
      }
    }
  }

  /** Tile coordinates and material depend on the physical world, independent of its discovery. */
  private ground(i: number): TerrainCell {
    const x = i % width,
      z = Math.floor(i / width)
    return { i, x, z, tint: groundTone(x, z) }
  }

  /** Eight neighbors are used for clues, four for walking. */
  around(i: number): number[] {
    return [
      i - width - 1,
      i - width,
      i - width + 1,
      i - 1,
      i + 1,
      i + width - 1,
      i + width,
      i + width + 1,
    ].filter(
      (n) =>
        n >= 0 && n < width * height && Math.abs((n % width) - (i % width)) <= 1 && connected(i, n),
    )
  }

  /** Prefer existing open land. A small cost for clearing scrub lets trails meet actual doorways. */
  private survey(start: number, end: number): number[] {
    // The haul track and the bridge approach must not enter a third district en route.
    const from = this.cells[start]?.place,
      to = this.cells[end]?.place
    const other = from && to ? STORY_ATLAS_SCENES.filter((s) => s.id !== from && s.id !== to) : []
    const best = new Map<number, number>([[start, 0]]),
      prev = new Map<number, number>()
    const open = new Set([start])
    while (open.size) {
      let here = -1,
        cost = Infinity
      for (const i of open) {
        const priority =
          best.get(i)! +
          Math.abs((end % width) - (i % width)) +
          Math.abs(Math.floor(end / width) - Math.floor(i / width))
        if (priority < cost) {
          here = i
          cost = priority
        }
      }
      if (here === end) break
      open.delete(here)
      for (const n of steps(here)) {
        const cell = this.cells[n]
        if (other.some((s) => inDistrict(n, s.id, cell?.plot?.city))) continue
        if (
          n !== end &&
          ((cell?.place &&
            cell.place !== this.cells[start]?.place &&
            cell.place !== this.cells[end]?.place) ||
            cell?.station != null ||
            this.mines.has(n) ||
            this.covered.has(n) ||
            (garden(n) && !cell?.plot) ||
            this.sites.some((s) => s.deck.includes(n)) ||
            this.scenery.has(n))
        )
          continue
        const score = best.get(here)! + (cell?.place ? 40 : cell ? 1 : this.water.has(n) ? 24 : 9)
        if (score >= (best.get(n) ?? Infinity)) continue
        best.set(n, score)
        prev.set(n, here)
        open.add(n)
      }
    }
    if (!prev.has(end)) throw Error('No route from ' + start + ' to ' + end)
    const path = [end]
    while (path[0] !== start) path.unshift(prev.get(path[0]!)!)
    for (const i of path) {
      if (!this.cells[i]) {
        const bridge = this.water.delete(i)
        this.cells[i] = {
          ...this.ground(i),
          ...(bridge
            ? { bridge: { vertical: path.includes(i - width) || path.includes(i + width) } }
            : {}),
        }
      }
      this.protected.add(i)
      for (const n of steps(i)) this.protected.add(n)
    }
    return path
  }

  /** Puzzle footprints reserve their own banks, rewards and mine masks. */
  private prepare(site: Site): void {
    const cx = site.center % width,
      cz = Math.floor(site.center / width)
    const radius = site.id === 'ferry' ? 6 : site.id === 'lights' ? 5 : 4
    for (let z = cz - radius; z <= cz + radius; z++)
      for (let x = cx - 5; x <= cx + 5; x++) {
        const i = index(x, z),
          a = x - cx,
          b = z - cz
        if (this.authored.has(i) || this.lots.get(i)?.shop) continue
        if (site.id === 'lights' && Math.abs(a) + Math.abs(b) > 6) continue
        if (site.id === 'quarry' && (Math.abs(a) > 4 || Math.abs(b) > 3)) continue
        if (site.id === 'ferry' && Math.abs(b) < 2) {
          delete this.cells[i]
          this.water.add(i)
          this.scenery.add(i)
          continue
        }
        this.water.delete(i)
        const station = site.stations.indexOf(i)
        this.cells[i] = { ...this.ground(i), site, ...(station >= 0 ? { station } : {}) }
        let symbol = 'o'
        if (site.id === 'quarry' && site.claims.has(i))
          symbol = ['o......', '..*..*.', '.*.....', '....*..', '..*....'][b + 2]![a + 3]!
        if (site.id === 'ferry') {
          symbol = ['oo...o...oo', 'o...*..*..o', 'o.*......*o', 'o..*..*..oo', 'ooooooooooo'][
            Math.abs(b) - 2
          ]![a + 5]!
          if (a === 0 && [3, 4].includes(Math.abs(b))) symbol = '.'
          if (Math.abs(b) === 2 && (a === 2 || a === 3)) symbol = 'o'
        }
        if (symbol === '*') this.mines.add(i)
        if (symbol !== 'o') this.covered.add(i)
        for (const k of this.around(i)) this.protected.add(k)
      }
  }
}
