import { sunlight, windShrines, windSite } from './prism.js'
import { Countryside, steps, hike } from './countryside.js'
import { chordIssue } from './quick-open.js'
import type { ChordIssue, TrailMemory, StoryProgress } from '../types/story.js'
import type { TrailAction, Site, Passage, PlaceId } from '../types/countryside.js'
import {
  canEnterNorthRoad,
  canEnterQuarry,
  canUseStoryLift,
  canUseHaulTrack,
} from './story-world-access.js'
import { NORTHWEST_PORTALS, readyForValley } from './northwest-world.js'
import { width, index } from './wild-country.js'

/** Stable center of a surveyed patch, independent of camera position. */
export function surveyCenter(i: number): number {
  return index(Math.floor((i % width) / 4) * 4 + 2, Math.floor(i / (4 * width)) * 4 + 2)
}

/** The campaign, field and map use the same checks for access to adjacent regions. */
export function canCross(r: Passage, p: StoryProgress): boolean {
  const portal = NORTHWEST_PORTALS.find(
    (link) => link.scene === r.from && link.destination === r.to,
  )
  if (r.from === 'blockade-pass' && r.to === 'reed-camp') return readyForValley(p)
  if (portal) return !!p.facts?.includes(portal.requires)
  if (r.from === 'camp' && r.to === 'north-road') return canEnterNorthRoad(p)
  if (r.from === 'north-road' && r.to === 'quarry-yard') return canEnterQuarry(p)
  if (r.from === 'north-road' && r.to === 'tower-landing') return canUseStoryLift(p)
  if (r.from === 'quarry-yard' && r.to === 'quarry-passage')
    return !!p.world?.scenes.find((s) => s.id === 'quarry-yard')?.operated.includes(22)
  if (r.from === 'quarry-machine' && r.to === 'north-road') {
    const mine = p.world?.scenes.find((s) => s.id === 'quarry-machine')
    return !!mine && canUseHaulTrack(mine.collected, mine.operated)
  }
  if (r.from === 'awakening' || (r.from === 'trail' && r.to === 'approach')) {
    const saved = p.world?.scenes.find((s) => s.id === r.from)
    return !!saved?.practicedReveal && (r.from === 'trail' || saved.practicedFlag)
  }
  return true
}

/** Find a sequence of physical exits without creating a new scene or granting any discovery. */
export function directions(
  land: Countryside,
  from: PlaceId,
  to: PlaceId,
  p: StoryProgress,
): Passage[] {
  const reached = new Map<PlaceId, Passage[]>([[from, []]])
  for (const [id, path] of reached) {
    if (id === to) return path
    for (const road of land.passages) {
      if (road.from === id && !reached.has(road.to) && canCross(road, p))
        reached.set(road.to, [...path, road])
    }
  }
  return []
}

/** A bounded delta over deterministic terrain. The story session still owns the nearby doorway. */
export class Trail {
  wildlife?: import('../types/wildlife.js').PopulationMemory
  readonly land: Countryside
  readonly revealed = new Set<number>()
  readonly flags = new Set<number>()
  readonly triggered = new Set<number>()
  readonly opened = new Set<number>()
  readonly surveyed = new Set<number>()
  readonly mirrors = windShrines.map((p) => p.initial)
  lights = 25
  winches = 0
  position: number | null = null
  health = 3
  stamina: number | undefined

  /** Materialize only safe public deltas and validate the player's saved footing. */
  constructor(land: Countryside, m?: TrailMemory) {
    this.land = land
    if (!m) return
    for (const i of m.surveyed ?? []) this.surveyed.add(surveyCenter(i))
    if (m.wildlife) this.wildlife = m.wildlife
    this.stamina = m.stamina
    this.lights = m.lights
    this.winches = m.winches
    windShrines.forEach((p, j) => {
      const mask = m.mirrors?.[j]
      if (mask !== undefined && Number.isInteger(mask) && mask >= 0 && mask < 1 << p.mirrors.length)
        this.mirrors[j] = mask
    })
    for (const i of m.revealed) if (land.covered.has(i) && !land.mines.has(i)) this.revealed.add(i)
    for (const i of m.flagged) if (land.covered.has(i)) this.flags.add(i)
    for (const i of m.triggered) if (this.flags.has(i) && land.mines.has(i)) this.triggered.add(i)
    for (const s of land.sites) if (m.opened.includes(s.reward)) this.opened.add(s.reward)
    for (const i of m.opened)
      if (land.caches.has(i) || land.lots.get(i)?.shop?.chest === i) this.opened.add(i)
    this.health = m.health
    if (m.position !== null && this.safe(m.position)) this.position = m.position
  }

  /** Save only cells whose state differs from the generated terrain. */
  checkpoint(): TrailMemory {
    if (this.position !== null) this.survey(this.position)
    return {
      ...(this.surveyed.size ? { surveyed: [...this.surveyed] } : {}),
      ...(this.wildlife ? { wildlife: this.wildlife } : {}),
      ...(this.stamina ? { stamina: this.stamina } : {}),
      revealed: [...this.revealed],
      flagged: [...this.flags],
      triggered: [...this.triggered],
      opened: [...this.opened],
      ...(this.mirrors.some((mask, i) => mask !== windShrines[i]!.initial)
        ? { mirrors: [...this.mirrors] }
        : {}),
      lights: this.lights,
      winches: this.winches,
      position: this.position,
      health: this.health,
    }
  }

  /** One sighting per four-by-four patch keeps a long journey small in storage. */
  survey(i: number): void {
    this.surveyed.add(surveyCenter(i))
  }

  /** The completed ferry spans the reserved water cells and retracts both winches. */
  deck(i: number): boolean {
    const ferry = this.land.sites[1]!
    return this.winches === 3 && (ferry.deck.includes(i) || ferry.stations.includes(i))
  }

  /** Completion depends on the puzzle state, never proximity to its prize. */
  solved(s: Site): boolean {
    if (s.id === 'lights') return this.lights === 31
    if (s.id === 'ferry') return this.winches === 3
    return [...s.claims].every((i) => this.flags.has(i) === this.land.mines.has(i))
  }

  /** Authored ground is entered by the story session, never by the wilderness flood fill. */
  safe(i: number): boolean {
    const c = this.land.cells[i]
    return (
      this.deck(i) ||
      (!!c &&
        !c.place &&
        !c.plot?.blocked &&
        c.station === undefined &&
        (!this.land.covered.has(i) || this.revealed.has(i)))
    )
  }

  /** Include unmarked squares and flags just across the active district boundary. */
  quickOpenIssue(i: number, localHidden = 0, localFlags = 0): ChordIssue | null {
    const around = this.land.around(i)
    const flags = localFlags + around.filter((n) => this.flags.has(n)).length
    const hidden =
      localHidden +
      around.filter((n) => this.land.covered.has(n) && !this.revealed.has(n) && !this.flags.has(n))
        .length
    return chordIssue(this.land.nearby.get(i) ?? 0, flags, hidden)
  }

  /** Determine where to stand before the requested operation, using revealed cells only. */
  plan(
    start: number,
    i: number,
    secondary: boolean,
    access: (n: number) => boolean = () => true,
    through: (n: number) => boolean = () => false,
    localHidden = 0,
    localFlags = 0,
  ): TrailAction | null {
    const c = this.land.cells[i]
    if (!access(i)) return null
    if (c?.place || (!c && !this.deck(i))) return null
    const closed = this.land.covered.has(i) && !this.revealed.has(i)
    if (secondary && closed && !this.triggered.has(i))
      return { action: 'flag', path: [start], destination: i }
    if (this.flags.has(i)) return null
    const station = c?.station !== undefined && !this.deck(i)
    if (secondary && (station || this.quickOpenIssue(i, localHidden, localFlags))) return null
    const path = hike(start, i, (n) => through(n) || (this.safe(n) && access(n)), closed || station)
    if (!path) return null
    return {
      path,
      destination: i,
      action: station ? 'operate' : closed ? 'reveal' : secondary ? 'chord' : 'walk',
    }
  }

  /** Reveal a connected zero basin, stopping at all scene boundaries and player flags. */
  excavate(i: number, allowed: (n: number) => boolean = () => true): boolean {
    if (!allowed(i) || !this.land.covered.has(i) || this.flags.has(i) || this.revealed.has(i))
      return false
    if (this.land.mines.has(i)) {
      this.flags.add(i)
      this.triggered.add(i)
      return true
    }
    const queue = new Set([i])
    for (const n of queue) {
      if (!allowed(n) || this.flags.has(n) || this.revealed.has(n) || !this.land.covered.has(n))
        continue
      this.revealed.add(n)
      if (!this.land.nearby.get(n)) for (const k of this.land.around(n)) queue.add(k)
    }
    return false
  }

  /** Apply a planned action once the avatar reaches it. A chest pays only on arrival. */
  apply(a: TrailAction, localFlags = 0): number {
    const i = a.destination,
      t = this.land.cells[i]
    if (a.action === 'flag') {
      if (this.triggered.has(i) || (t?.site?.id === 'quarry' && this.solved(t.site))) return 0
      if (!this.flags.delete(i)) this.flags.add(i)
      return 0
    }
    const standing = a.path.at(-1)!
    for (const n of a.path) if (this.safe(n)) this.survey(n)
    if (this.safe(standing)) this.position = standing
    if (a.action === 'walk' && this.position === i && standing === i) {
      const j = windSite(i),
        p = windShrines[j]
      if (p && !sunlight(p, this.mirrors[j]!).solved) {
        this.mirrors[j] = this.mirrors[j]! ^ (1 << p.mirrors.indexOf(i))
        if (sunlight(p, this.mirrors[j]!).solved) return 85
      }
    }
    if (a.action === 'operate' && t?.station !== undefined && steps(i).includes(standing)) {
      const j = t.station
      if (t.site?.id === 'lights' && this.lights !== 31)
        this.lights ^= (1 << j) | (1 << ((j + 1) % 5)) | (1 << ((j + 4) % 5))
      if (t.site?.id === 'ferry') this.winches |= 1 << j
    }
    if (a.action === 'reveal' && steps(i).includes(standing)) {
      if (this.excavate(i)) this.health--
      if (this.safe(i)) this.position = i
    }
    if (a.action === 'chord' && i === standing) {
      const around = this.land.around(i)
      if (
        localFlags + around.filter((n) => this.flags.has(n)).length ===
        (this.land.nearby.get(i) ?? 0)
      )
        for (const n of around) if (this.health > 0 && this.excavate(n)) this.health--
    }
    if (this.health === 0) {
      this.position = null
      this.health = 3
      return 0
    }
    if (
      this.position !== null &&
      this.land.lots.get(this.position)?.shop?.chest === this.position &&
      !this.opened.has(this.position)
    ) {
      this.opened.add(this.position)
      return this.land.lots.get(this.position)?.city === 'camp' ? 90 : 145
    }
    if (
      this.position !== null &&
      this.land.caches.has(this.position) &&
      !this.opened.has(this.position)
    ) {
      this.opened.add(this.position)
      return 20
    }
    for (const site of this.land.sites)
      if (site.reward === this.position && this.solved(site) && !this.opened.has(site.reward)) {
        this.opened.add(site.reward)
        return 45
      }
    return 0
  }
}
