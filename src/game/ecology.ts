import { ladders } from './escarpments.js'
import { hike, steps } from './countryside.js'
import type { Countryside } from './countryside.js'
import { width, index, layout, hash, valley } from './wild-country.js'
import type { Animal, Species, PopulationMemory, Beast } from '../types/wildlife.js'
import type { PlaceId } from '../types/countryside.js'

import { species } from './species.js'
export { species } from './species.js'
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
  constructor(
    land: Countryside,
    memory?: PopulationMemory,
    revealed: ReadonlySet<number> = new Set(),
  ) {
    this.land = land
    this.roads = new Set(land.passages.flatMap((r) => r.path))
    this.clock = memory?.clock ?? 0
    for (const [id, position, hp, rest, heading] of memory?.members ?? []) {
      const family = species.find((d) => d.id === id)
      if (!family || this.members.some((a) => a.id === id)) continue
      if (
        hp &&
        (this.at(position) ||
          (!this.range(family.area).has(position) &&
            this.returnStep(
              family.area,
              position,
              (n) => !land.covered.has(n) || revealed.has(n),
            ) === undefined))
      )
        continue
      this.members.push({
        ...family,
        position: hp ? position : -1,
        hp: Math.min(hp, beastHealth(family)),
        ...(hp && memory?.disengaged?.includes(id) ? { disengaged: true } : {}),
        ...(hp && memory?.hostile?.includes(id) ? { hostile: true } : {}),
        heading,
        rest,
        activity: rest ? 'feed' : 'wander',
      })
    }
  }
  /** A pursuit can end on a road or a cleared minefield. Return one safe step per tick. */
  private returnStep(
    area: PlaceId,
    start: number,
    allowed: (n: number) => boolean,
  ): number | undefined {
    const habitat = this.range(area)
    const queue = new Map([[start, start]])
    for (const [i, first] of queue) {
      const tile = this.land.cells[i]
      if (
        !tile ||
        tile.place ||
        tile.plot ||
        tile.bridge ||
        tile.site ||
        this.land.caches.has(i) ||
        !allowed(i)
      )
        continue
      if (habitat.has(i)) return first
      for (const n of steps(i)) {
        if (!queue.has(n) && span(start, n) <= 12) queue.set(n, i === start ? n : first)
      }
    }
    return undefined
  }
  /** Favor connected habitat along the public paths, preserving the walkable road itself. */
  range(area: PlaceId): ReadonlySet<number> {
    const cached = this.habitat.get(area)
    if (cached) return cached
    // Outskirts share the local species pool, never the settlement itself.
    const [x, z] = area === 'camp' ? [121, 141] : area === 'reed-camp' ? [54, 46] : layout[area]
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
      this.land.passages
        .filter((r) => r.from === area)
        .flatMap((r) =>
          (area === 'camp' || area === 'reed-camp'
            ? r.path.filter((n) => !this.land.cells[n]?.plot)
            : r.path
          ).slice(0, 16),
        ),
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
    const disengaged = this.members.filter((a) => a.disengaged && a.hp).map((a) => a.id)
    return {
      ...(disengaged.length ? { disengaged } : {}),
      ...(this.members.some((a) => a.hostile && a.hp)
        ? { hostile: this.members.filter((a) => a.hostile && a.hp).map((a) => a.id) }
        : {}),
      clock: this.clock,
      members: this.members.map((a) => [a.id, a.position, a.hp, a.rest, a.heading]),
    }
  }
  /** Only living individuals occupy ground. */
  at(i: number): Animal | undefined {
    return this.members.find((a) => a.hp > 0 && a.position === i)
  }
  /** Recycle a provoked individual only when the traveler actually leaves its range.
   * Changing the camera, closing a window or returning from a fight cannot erase a grudge. */
  releaseDistant(player: number): void {
    for (const a of this.members) {
      if (a.disengaged && span(player, a.position) > 6) delete a.disengaged
      if (a.hp && a.hostile && span(player, a.position) > 26) {
        this.retire(a)
        a.rest = 3
      }
    }
  }
  /** Populate nearby habitats independently of discovery. Replacements enter from offscreen. */
  enter(nearby: ReadonlySet<PlaceId>, player: number, allowed: (i: number) => boolean): void {
    this.releaseDistant(player)
    for (const s of species) {
      if (!nearby.has(s.area) || this.members.some((a) => a.id === s.id)) continue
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
    const ambush = index(90, 120)
    if (
      first &&
      a.id === 55 &&
      group.has(ambush) &&
      allowed(ambush) &&
      !this.at(ambush) &&
      player !== ambush
    ) {
      a.position = ambush
      a.hp = beastHealth(a)
      a.rest = 0
      return
    }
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
    delete a.hostile
    delete a.disengaged
    a.hp = 0
    a.position = -1
    a.rest = 38 + Math.floor(hash(a.id, this.clock, 19) * 25)
  }
  /** Patrol shots do not award player XP or collection credit. */
  repel(id: number): void {
    const a = this.members.find((m) => m.id === id && m.hp)
    if (!a) return
    a.hp = Math.max(0, a.hp - Math.ceil(beastHealth(a) / 2))
    if (!a.hp) this.retire(a)
    else {
      a.disengaged = true
      a.rest = 1
      a.activity = 'escape'
    }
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
    if (!nearbyOnly) this.releaseDistant(player)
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
      // Reading the opening dialogue or solving the board must not time out the ambush.
      // After a successful escape the fox has a cooldown and resumes roaming.
      if (
        a.id === 55 &&
        !a.disengaged &&
        !a.hostile &&
        !a.rest &&
        player % width < a.position % width &&
        span(player, a.position) > 3 &&
        a.position === index(90, 120)
      )
        continue
      const habitat = this.range(a.area)
      const from = a.position
      if (!habitat.has(from)) {
        if (a.rest) a.rest--
        else {
          const next = this.returnStep(
            a.area,
            from,
            (n) => n === from || (n !== player && allowed(n) && !this.at(n)),
          )
          if (next !== undefined) a.position = next
        }
        continue
      }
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
      if (!a.rest && a.hostile && !a.disengaged && span(player, from) <= 4) {
        const path = hike(
          from,
          player,
          (n) => habitat.has(n) && allowed(n) && !this.at(n) && span(n, player) <= 6,
          true,
        )
        if (path && path.length <= 6) {
          if (path.length > 1) a.position = path[1]!
          a.activity = 'stalk'
          a.rest = 0
          continue
        }
      }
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
      if (!a.hostile && a.hp < beastHealth(a) && this.clock % 3 === 0) a.hp++
    }
  }
}
