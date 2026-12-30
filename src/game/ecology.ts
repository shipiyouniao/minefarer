import { ladders } from './escarpments.js'
import { hike, steps } from './countryside.js'
import type { Countryside } from './countryside.js'
import { width, layout, hash, valley } from './wild-country.js'
import type { Animal, Species, PopulationMemory, Beast } from '../types/wildlife.js'
import type { PlaceId } from '../types/countryside.js'

/** IDs identify field records, never coordinates. The land supplies all feeding grounds. */
export const species: readonly Species[] = [
  { id: 1, area: 'trail', beast: 'stag', level: 1 },
  { id: 2, area: 'approach', beast: 'fox', level: 2 },
  { id: 3, area: 'north-road', beast: 'fox', level: 3 },
  { id: 4, area: 'quarry-yard', beast: 'stag', level: 4 },
  { id: 5, area: 'quarry-passage', beast: 'fox', level: 5 },
  { id: 6, area: 'quarry-machine', beast: 'stag', level: 5 },
  { id: 7, area: 'tower-landing', beast: 'stag', level: 4 },
  { id: 8, area: 'northwest-bridge', beast: 'fox', level: 7 },
  { id: 9, area: 'blockade-pass', beast: 'stag', level: 8 },
  { id: 10, area: 'old-ferry', beast: 'ray', level: 9 },
  { id: 11, area: 'driftwood-bank', beast: 'moth', level: 10 },
  { id: 12, area: 'split-bank', beast: 'ray', level: 11 },
  { id: 13, area: 'upstream-steps', beast: 'moth', level: 12 },
  { id: 14, area: 'approach', beast: 'stag', level: 2 },
  { id: 15, area: 'north-road', beast: 'stag', level: 3 },
  { id: 16, area: 'quarry-yard', beast: 'fox', level: 4 },
  { id: 17, area: 'quarry-passage', beast: 'stag', level: 5 },
  { id: 18, area: 'quarry-machine', beast: 'fox', level: 5 },
  { id: 19, area: 'tower-landing', beast: 'fox', level: 4 },
  { id: 20, area: 'northwest-bridge', beast: 'stag', level: 7 },
  { id: 21, area: 'blockade-pass', beast: 'fox', level: 8 },
  { id: 22, area: 'old-ferry', beast: 'moth', level: 9 },
  { id: 23, area: 'driftwood-bank', beast: 'ray', level: 10 },
  { id: 24, area: 'split-bank', beast: 'moth', level: 11 },
  { id: 25, area: 'upstream-steps', beast: 'ray', level: 12 },
  { id: 26, area: 'approach', beast: 'fox', level: 2 },
  { id: 27, area: 'quarry-passage', beast: 'fox', level: 5 },
  { id: 28, area: 'split-bank', beast: 'ray', level: 11 },
  { id: 29, area: 'driftwood-bank', beast: 'ray', level: 10 },
  { id: 30, area: 'north-road', beast: 'stag', level: 3 },
  { id: 31, area: 'approach', beast: 'hare', level: 2 },
  { id: 32, area: 'north-road', beast: 'owl', level: 3 },
  { id: 33, area: 'quarry-yard', beast: 'hare', level: 4 },
  { id: 34, area: 'quarry-passage', beast: 'owl', level: 5 },
  { id: 35, area: 'quarry-machine', beast: 'owl', level: 5 },
  { id: 36, area: 'tower-landing', beast: 'hare', level: 4 },
  { id: 37, area: 'northwest-bridge', beast: 'owl', level: 7 },
  { id: 38, area: 'blockade-pass', beast: 'hare', level: 8 },
  { id: 39, area: 'old-ferry', beast: 'crab', level: 9 },
  { id: 40, area: 'driftwood-bank', beast: 'heron', level: 10 },
  { id: 41, area: 'split-bank', beast: 'crab', level: 11 },
  { id: 42, area: 'upstream-steps', beast: 'heron', level: 12 },
  { id: 43, area: 'approach', beast: 'hare', level: 2 },
  { id: 44, area: 'north-road', beast: 'hare', level: 3 },
  { id: 45, area: 'quarry-yard', beast: 'owl', level: 4 },
  { id: 46, area: 'quarry-passage', beast: 'hare', level: 5 },
  { id: 47, area: 'quarry-machine', beast: 'hare', level: 5 },
  { id: 48, area: 'tower-landing', beast: 'owl', level: 4 },
  { id: 49, area: 'northwest-bridge', beast: 'hare', level: 7 },
  { id: 50, area: 'blockade-pass', beast: 'owl', level: 8 },
  { id: 51, area: 'old-ferry', beast: 'heron', level: 9 },
  { id: 52, area: 'driftwood-bank', beast: 'crab', level: 10 },
  { id: 53, area: 'split-bank', beast: 'heron', level: 11 },
  { id: 54, area: 'upstream-steps', beast: 'crab', level: 12 },
]
/** The journal and field use the same life total. */
export function beastHealth(d: Species): number {
  return 10 + d.level * 3
}
/** Ground distance ignores camera angle. */
export function span(a: number, b: number): number {
  return (
    Math.abs((a % width) - (b % width)) + Math.abs(Math.floor(a / width) - Math.floor(b / width))
  )
}
/** Predators prefer their own prey even in a skirmish. */
export function hunts(a: Beast, b: Beast): boolean {
  return (
    (a === 'owl' && b === 'hare') ||
    (a === 'heron' && b === 'crab') ||
    (a === 'fox' && b === 'stag') ||
    (a === 'ray' && b === 'moth')
  )
}

/** Each district contains a connected habitat. Clearings are selected by terrain, never a spawn tile. */
export class Ecology {
  readonly members: Animal[] = []
  private readonly land: Countryside
  private readonly roads: Set<number>
  private readonly habitat = new Map<PlaceId, Set<number>>()
  private readonly rims = new Set<number>()
  private readonly flowers = new Set<number>()
  clock = 0
  /** Resolve the stored individuals against immutable terrain once per visit. */
  constructor(land: Countryside, memory?: PopulationMemory) {
    this.land = land
    this.roads = new Set(land.passages.flatMap((r) => r.path))
    this.clock = memory?.clock ?? 0
    for (const [id, position, hp, rest, heading] of memory?.members ?? []) {
      const family = species.find((d) => d.id === id)
      if (!family || this.members.some((a) => a.id === id)) continue
      if (hp && (!this.range(family.area).has(position) || this.at(position))) continue
      this.members.push({
        ...family,
        position: hp ? position : -1,
        hp: Math.min(hp, beastHealth(family)),
        heading,
        rest,
        activity: rest ? 'feed' : 'wander',
      })
    }
  }
  /** Favor connected habitat along the public paths, preserving the walkable road itself. */
  range(area: PlaceId): ReadonlySet<number> {
    const cached = this.habitat.get(area)
    if (cached) return cached
    const [x, z] = layout[area]
    const candidates = new Set<number>()
    for (let row = z - 16; row <= z + 16; row++)
      for (let col = x - 16; col <= x + 16; col++) {
        const n = row * width + col,
          t = this.land.cells[n]
        if (
          !t ||
          t.x !== col ||
          Math.hypot(row - z, col - x) > 16 ||
          valley(col, row) !== valley(x, z) ||
          ladders.has(n) ||
          ladders.has(n - width) ||
          t.site ||
          t.plot ||
          t.place ||
          t.bridge ||
          this.roads.has(n) ||
          this.land.caches.has(n) ||
          this.land.covered.has(n)
        )
          continue
        const next = steps(n)
        if (
          next.filter((k) => {
            const b = this.land.cells[k]
            return (
              b &&
              !b.place &&
              !b.plot &&
              !b.site &&
              !this.land.covered.has(k) &&
              !this.land.caches.has(k) &&
              !b.bridge
            )
          }).length < 3
        )
          continue
        if (this.land.around(n).some((k) => this.land.water.has(k))) this.rims.add(n)
        if (hash(col, row, 29) > 0.84 || this.land.detours.has(n)) this.flowers.add(n)
        candidates.add(n)
      }
    let best = new Set<number>()
    let score = -1
    const edges = new Set(
      this.land.passages.filter((r) => r.from === area).flatMap((r) => r.path.slice(0, 16)),
    )
    for (const start of candidates) {
      const group = new Set([start])
      candidates.delete(start)
      for (const n of group) for (const k of steps(n)) if (candidates.delete(k)) group.add(k)
      const access = [...group].filter((n) => steps(n).some((k) => edges.has(k))).length
      const rating = Math.min(70, group.size) + Math.min(10, access) * 8
      if (access && rating > score) {
        best = group
        score = rating
      }
    }
    // Areas without accessible habitat remain empty until their paths are surveyed.
    this.habitat.set(area, best)
    return best
  }
  /** Store only individual state, never terrain or derived stats. */
  save(): PopulationMemory {
    return {
      clock: this.clock,
      members: this.members.map((a) => [a.id, a.position, a.hp, a.rest, a.heading]),
    }
  }
  /** Only living individuals occupy ground. */
  at(i: number): Animal | undefined {
    return this.members.find((a) => a.hp > 0 && a.position === i)
  }
  /** Discover populations by walking into the district. Offscreen replacements come from the margins. */
  enter(known: ReadonlySet<PlaceId>, player: number, allowed: (i: number) => boolean): void {
    for (const s of species) {
      if (!known.has(s.area) || this.members.some((a) => a.id === s.id)) continue
      const a: Animal = {
        ...s,
        position: -1,
        hp: 0,
        rest: 0,
        heading: s.id % 4,
        activity: 'wander',
      }
      this.members.push(a)
      this.arrive(a, player, allowed, true)
    }
  }
  /** Select an unoccupied meadow with a route out. Never replace a vanishing creature in view. */
  private arrive(a: Animal, player: number, allowed: (i: number) => boolean, first = false): void {
    const group = this.range(a.area)
    const others = this.members.filter((b) => b.hp && b.area === a.area)
    let best = -1,
      score = -Infinity
    for (const n of group) {
      if (
        !allowed(n) ||
        this.at(n) ||
        span(n, player) < (first ? 2 : 9) ||
        steps(n).filter((k) => group.has(k)).length < 2
      )
        continue
      const gap = others.length ? Math.min(...others.map((b) => span(b.position, n))) : 0
      const rating =
        hash(n, a.id, this.clock + 11) +
        (this.flowers.has(n) ? 0.55 : 0) +
        (a.beast === 'ray' && this.rims.has(n) ? 1 : 0) -
        (others.length ? Math.abs(gap - 6) : Math.abs(span(n, player) - 5)) * 0.9
      if (rating > score) {
        score = rating
        best = n
      }
    }
    if (best < 0) return
    a.position = best
    a.hp = beastHealth(a)
    a.rest = first ? 2 : 1
    a.activity = 'wander'
  }
  /** Defeats and natural deaths share a cooldown, with no reward for the latter. */
  retire(a: Animal): void {
    a.hp = 0
    a.position = -1
    a.rest = 38 + Math.floor(hash(a.id, this.clock, 19) * 25)
  }
  /** Move one tile at a time. Residents avoid bottlenecks and never occupy the same cell. */
  tick(
    player: number,
    allowed: (n: number) => boolean,
    inView: (n: number) => boolean,
    engaged: ReadonlySet<number> = new Set(),
    nearbyOnly = false,
  ): void {
    this.clock = (this.clock + 1) % 29400
    const creatures = this.members.filter((a) => a.hp > 0)
    for (const a of this.members) {
      if (engaged.has(a.id)) continue
      if (!a.hp) {
        if (nearbyOnly) continue
        if (a.rest > 0) a.rest--
        if (!a.rest) this.arrive(a, player, (n) => allowed(n) && !inView(n))
        continue
      }
      if (!allowed(a.position) || (nearbyOnly && span(player, a.position) > 10)) continue
      const habitat = this.range(a.area)
      const from = a.position
      /** Look for food or danger only within a short reachable distance. */
      const nearby = creatures
        .filter(
          (b) =>
            b !== a &&
            b.hp &&
            span(from, b.position) <= 7 &&
            habitat.has(b.position) &&
            allowed(b.position),
        )
        .sort((b, c) => span(b.position, from) - span(c.position, from))
      const threat = nearby.find(
        (b) => hunts(b.beast, a.beast) && !b.rest && span(from, b.position) <= 4,
      )
      const prey = nearby.find((b) => hunts(a.beast, b.beast))
      /** During combat active participants are protected until their advertised attack resolves. */
      const free = (n: number) => habitat.has(n) && allowed(n) && n !== player && !this.at(n)
      const options = steps(from).filter(free)
      if (threat && !a.rest && this.clock % 4 !== a.id % 4) {
        a.activity = 'escape'
        const n = options.sort((i, j) => span(j, threat.position) - span(i, threat.position))[0]
        if (n !== undefined && span(n, threat.position) > span(from, threat.position)) {
          a.position = n
          continue
        }
      }
      if (a.rest > 0) {
        a.rest--
        continue
      }
      if (prey && this.clock % 16 < 12) {
        const path = hike(from, prey.position, free, true)
        if (path && path.length <= 8) {
          a.activity = 'stalk'
          if (path.length > 1) a.position = path[1]!
          else if (!engaged.has(prey.id)) {
            const shell = prey.beast === 'stag' && this.clock % 3 === 0
            if (shell) {
              a.hp = Math.max(0, a.hp - 5)
              a.rest = 3
              prey.activity = 'escape'
              if (!a.hp) this.retire(a)
            } else {
              prey.hp = Math.max(0, prey.hp - 4 - a.level)
              prey.rest = 0
              prey.activity = 'escape'
              if (!prey.hp) {
                this.retire(prey)
                a.rest = 6
                a.activity = 'feed'
                a.hp = beastHealth(a)
              }
            }
          }
          continue
        }
      }
      if (a.beast === 'hare' && this.flowers.has(from) && this.clock % 3 === 0) {
        a.activity = 'graze'
        a.rest = 1
        continue
      }
      if (
        (a.beast === 'owl' && this.clock % 4 === 0) ||
        (a.beast === 'heron' && this.rims.has(from) && this.clock % 5 === 0)
      ) {
        a.rest = a.beast === 'owl' ? 1 : 3
        a.activity = 'feed'
        continue
      }
      if (a.beast === 'stag' && this.flowers.has(from) && this.clock % 4 === a.heading) {
        a.activity = 'graze'
        a.rest = 2
        continue
      }
      /** Favor reed banks, patches of flowers, and the previous direction of travel. */
      const rank = (n: number): number => {
        const food = ['crab', 'heron', 'ray'].includes(a.beast)
          ? this.rims.has(n)
          : this.flowers.has(n)
        const straight = steps(from).indexOf(n) === a.heading
        const close = span(n, player) <= 2
        return (
          hash(n, a.id, this.clock) +
          (a.beast === 'crab' && Math.abs(n - from) === 1 ? 0.68 : 0) +
          (a.beast === 'hare' ? Math.min(5, span(player, n)) * 0.88 : 0) +
          (a.beast === 'owl' ? (this.land.cells[n]?.rise ?? 0) * 0.88 : 0) +
          (straight ? 0.57 : 0) +
          (food ? 0.36 : 0) +
          (nearbyOnly && ['fox', 'ray'].includes(a.beast)
            ? span(from, player) - span(n, player)
            : 0) -
          (close && !nearbyOnly ? 0.66 : 0)
        )
      }
      const next = options.sort((i, j) => rank(j) - rank(i))[0]
      if (next === undefined) continue
      a.heading = steps(from).indexOf(next)
      a.position = next
      a.activity = ['owl', 'ray', 'moth'].includes(a.beast) ? 'glide' : 'wander'
      if (a.beast === 'stag' || (a.beast === 'moth' && this.flowers.has(next))) a.rest = 1
      if (a.hp < beastHealth(a) && this.clock % 3 === 0) a.hp++
    }
  }
}
