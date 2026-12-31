import { atlasRegionForScene } from '../game/atlas-regions.js'
import { keelRoute } from '../game/old-ferry.js'
import { cottage, hasCottage, alcoves, ripeness } from '../game/house.js'
import { beastLabel } from './wildlife.js'
import { Ecology, hunts, span } from '../game/ecology.js'
import { pursue } from '../game/wildlife.js'
import type { Contact, Animal } from '../types/wildlife.js'
import { Countryside, globalCell, steps, hike, inDistrict } from '../game/countryside.js'
import { Trail, canCross } from '../game/trail.js'
import { width, height, index, layout, valley } from '../game/wild-country.js'
import { STORY_ATLAS_SCENES } from '../game/story-atlas.js'
import { buildStoryBoard, storyPath } from '../game/story.js'
import { campResidents, isRegionalCamp } from '../game/regional-camps.js'
import { storyWorldScenes } from '../game/story-checkpoint.js'
import type { StoryViewState, StoryScene, TrailMemory } from '../types/story.js'
import type { FieldFrame, FieldTile, MapPoint } from '../types/field.js'
import type { PlaceId, Passage, Site, TrailAction } from '../types/countryside.js'
import type { Language } from '../types/localization.js'
import { buildingName, counterName } from './town.js'
import { buildings } from '../game/towns.js'
import { guardVolley } from '../game/town-watch.js'
import { neighbors, patrolName } from './neighbors.js'
import { windShrines, sunlight } from '../game/prism.js'
import { projectLight } from './sunlight.js'
import { waters } from '../game/pastimes.js'
import { label } from './trade-copy.js'
import { bearings } from './world-objectives.js'
import { message } from '../i18n.js'
import { storyField } from './story-field.js'
import { sightName, worldSceneName } from './world-copy.js'

/** The map and on-foot interaction use the same translated puzzle names. */
export function siteName(l: Language, s: Site): string {
  return s.id === 'lights'
    ? message(l, 'field.lights')
    : s.id === 'ferry'
      ? message(l, 'field.ferry')
      : message(l, 'field.quarry')
}

/** Build the visible disk and its soft boundary. Never send undiscovered tile data to WebGL. */
function discover(mask: Uint8Array, i: number, radius: number): void {
  const cx = i % width,
    cz = Math.floor(i / width)
  for (let y = Math.max(0, cz - radius); y <= Math.min(height - 1, cz + radius); y++) {
    const dx = Math.floor(Math.sqrt(radius * radius - (y - cz) ** 2))
    mask.fill(1, index(Math.max(0, cx - dx), y), index(Math.min(width - 1, cx + dx), y) + 1)
  }
}

// Only visibility changes can move a hidden tile's frontier. Flag and chest changes
// affect their own tiles, plus the quarry reward which depends on the set of marked mines.
/** Return changed indices even when a swapped flag leaves the total unchanged. */
function differences(a: readonly number[], b: readonly number[]): number[] {
  if (a === b || (a.length === b.length && a.every((n, i) => n === b[i]))) return []
  const diff = new Set(a)
  for (const n of b) if (!diff.delete(n)) diff.add(n)
  return [...diff]
}

/** Restrict outdoor changes to affected tiles. Beams and quest markers are composed afterwards. */
function outdoorChanges(land: Countryside, a: TrailMemory, b: TrailMemory): Set<number> {
  const dirty = new Set(differences(a.opened, b.opened))
  const flags = differences(a.flagged, b.flagged)
  for (const i of flags) dirty.add(i)
  for (const i of differences(a.triggered, b.triggered)) dirty.add(i)
  const footing = differences(a.revealed, b.revealed)
  for (const site of land.sites) {
    if (site.id === 'lights' && a.lights === b.lights) continue
    if (site.id === 'ferry' && a.winches === b.winches) continue
    if (site.id === 'quarry' && !flags.some((i) => site.claims.has(i))) continue
    dirty.add(site.reward)
    for (const i of site.stations) footing.push(i)
    for (const i of site.deck) footing.push(i)
  }
  for (const i of footing) {
    dirty.add(i)
    for (const n of steps(i)) dirty.add(n)
  }
  return dirty
}

/** The public frame is sparse and remains valid until the next completed action. */
export class WorldField {
  occupants: ReadonlyMap<number, number> = new Map()
  alertId: number | null = null
  readonly land = new Countryside()
  private language: Language = 'zh'
  private population: Ecology | null = null
  private trail = new Trail(this.land)
  private visible = new Uint8Array(width * height)
  private footprint = ''
  private chartRevision = 0
  private last: FieldTile[] = []
  private outdoorKey = ''
  private outdoorMemory: TrailMemory | undefined
  private outdoor: FieldTile[] = []
  private memoriesKey = ''
  private memories: readonly import('../types/story.js').StorySceneMemory[] = []
  private frame: FieldFrame | null = null
  private seen = new Set<PlaceId>()
  private active: StoryScene = STORY_ATLAS_SCENES[0]!
  private keys = false
  private planted: readonly number[] = []
  private base = 0
  private readonly centers = new Map<PlaceId, number>()
  private readonly open: Passage[] = []
  private readonly gates = new Map<number, Passage>()
  private readonly barriers = new Set<number>()
  private readonly surveyed = new Set<number>()

  /** Keep map icons fixed at actual walkable anchors. */
  constructor() {
    for (const s of STORY_ATLAS_SCENES) {
      const [, , x, z] = layout[s.id]
      this.centers.set(s.id, globalCell(s, z * s.rows[0]!.length + x))
    }
  }

  /** Recompute limits only after discovery. Link both banks when the actual trail has been found. */
  private fog(state: StoryViewState): void {
    const p = state.progress
    const seen = new Set<PlaceId>(p.world?.scenes.map((s) => s.id) ?? [])
    seen.add(this.active.id)
    if (p.facts?.includes('camp-reached')) seen.add('camp')
    if (p.facts?.includes('reed-camp-reached')) seen.add('reed-camp')
    this.open.length = 0
    // A restored save can change a distant crossing without changing the local exits.
    const routes: number[] = []
    for (const [n, road] of this.land.passages.entries()) {
      if (!seen.has(road.from) || !canCross(road, p)) continue
      const local = road.from === this.active.id && storyPath(state.board, state.player, road.start)
      if (local) this.open.push(road)
      if (local || seen.has(road.to)) routes.push(n)
    }
    // Only real footsteps reveal terrain. Looking at the map cannot survey another district.
    const position = this.trail.position
    if (position !== null) this.trail.survey(position)
    const key = [
      [...seen].sort().join('/'),
      this.open.map((r) => r.from + '-' + r.to).join('/'),
      routes.join(','),
    ].join('|')
    // Walking down a lit street must not invalidate every streamed chunk.
    if (
      this.footprint.startsWith(key + '|') &&
      [...this.surveyed].every((i) => this.trail.surveyed.has(i))
    ) {
      let expands = false
      for (const i of this.trail.surveyed) {
        if (this.surveyed.has(i)) continue
        this.surveyed.add(i)
        const cx = i % width,
          cz = Math.floor(i / width)
        for (let z = Math.max(0, cz - 10); z <= Math.min(cz + 10, height - 1); z++) {
          const r = Math.floor(Math.sqrt(100 - (z - cz) ** 2))
          if (
            this.visible
              .subarray(index(Math.max(0, cx - r), z), index(Math.min(width, cx + r + 1), z))
              .includes(0)
          )
            expands = true
        }
      }
      if (!expands) return
    }
    this.surveyed.clear()
    for (const i of this.trail.surveyed) this.surveyed.add(i)
    this.footprint = key + '|' + [...this.surveyed].join(',')
    this.seen = seen
    this.barriers.clear()
    this.visible.fill(0)
    for (const id of seen) {
      const r = id === 'camp' || id === 'reed-camp' ? 29 : id.startsWith('quarry-') ? 21 : 19
      discover(this.visible, this.centers.get(id)!, r)
    }
    for (const [i, s] of this.land.caches)
      if (seen.has(s.area)) {
        discover(this.visible, i, 12)
        if (s.kind === 'crossing') discover(this.visible, index(143, 89), 20)
      }
    for (const n of routes)
      for (const i of this.land.passages[n]!.path) discover(this.visible, i, 10)
    if (seen.size === STORY_ATLAS_SCENES.length) {
      this.visible.fill(1)
      return
    }
    for (const site of this.land.sites) {
      const region =
        site.id === 'quarry' ? 'quarry-passage' : site.id === 'lights' ? 'camp' : 'old-ferry'
      if (seen.has(region)) discover(this.visible, site.center, 10)
    }
    for (const road of this.open) for (const i of road.path) discover(this.visible, i, 2)
    for (const [i, plot] of this.land.lots)
      if (seen.has(plot.city)) {
        this.visible[i] = 1
        if (plot.shop || plot.surface !== 'grass') discover(this.visible, i, 6)
      }
    for (const i of this.trail.surveyed) discover(this.visible, i, 10)
    // Scenery beyond the roadblock is visible. Keep undiscovered chapter content inaccessible.
    const beyondPass = !seen.has('reed-camp') && !this.open.some((r) => r.to === 'reed-camp')
    const locked = STORY_ATLAS_SCENES.filter(
      (s) => !seen.has(s.id) && !this.open.some((r) => r.to === s.id),
    )
    for (const c of this.land.cells) {
      if (!c || !this.visible[c.i]) continue
      if (
        (beyondPass && valley(c.x, c.z)) ||
        locked.some((s) => inDistrict(c.i, s.id, c.plot?.city))
      )
        this.barriers.add(c.i)
    }
  }

  /** Map local actions and keyboard focus onto the global board. */
  global(i: number): number {
    return globalCell(this.active, i)
  }

  /** Helpers for paths and physical barriers always operate against the currently projected frame. */
  tile(i: number): FieldTile | undefined {
    return this.frame?.tiles[i]
  }
  /** Entry depends on actual footsteps in a reachable district, never a camera selection. */
  district(i: number): Passage | undefined {
    const c = this.land.cells[i]
    if (!c || c.place || !this.visible[i]) return
    return this.open.find((r) => inDistrict(i, r.to, c.plot?.city))
  }
  /** Find the nearest reachable verge of a known neighbour without auto-opening any squares. */
  approachDistrict(state: StoryViewState, target: number, destination: string): TrailAction | null {
    if (!this.open.some((p) => p.to === destination)) return null
    const start = this.trail.position ?? this.base
    const ground = this.crossing(state)
    /** Rank approachable ground by its distance to the requested tile. */
    const distance = (n: number) =>
      Math.abs((n % width) - (target % width)) +
      Math.abs(Math.floor(n / width) - Math.floor(target / width))
    const previous = new Map<number, number>([[start, start]])
    let closest: number | null = null
    for (const i of previous.keys()) {
      if (
        this.district(i)?.to === destination &&
        this.trail.safe(i) &&
        !this.land.cells[i]?.plot?.shop
      ) {
        if (closest === null || distance(i) < distance(closest)) closest = i
        if (distance(i) <= 1) break
      }
      for (const n of steps(i)) {
        if (previous.has(n)) continue
        if (ground.has(n) || (this.outsideAt(n) && this.trail.safe(n))) previous.set(n, i)
      }
    }
    if (closest === null) return null
    const path = [closest]
    while (path[0] !== start) path.unshift(previous.get(path[0]!)!)
    return { action: 'walk', destination: closest, path }
  }

  /** Public walkable cells for keyboard play use the same paths as pointer movement. */
  get paths(): readonly Passage[] {
    return this.open
  }
  /** Collect walkable cells, including disconnected banks. The hike starts at the actual footstep. */
  private crossing(state: StoryViewState): Set<number> {
    const residents = state.run
      ? []
      : campResidents(
          state.progress,
          !!state.campaign?.stages.some((s) => s.id === 'tower-relay' && s.cleared),
        )
    const ground = new Set<number>()
    // Keep a closed story gate authoritative even if its far side touches the verge.
    const sealed = state.board.scene.mechanisms?.some((m) => state.board.walls.includes(m.gate))
    const floor = sealed ? new Set([state.player]) : null
    if (floor)
      for (const k of floor)
        for (const n of steps(this.global(k))) {
          const tile = this.land.cells[n]
          if (
            tile?.place === this.active.id &&
            tile.local !== undefined &&
            !state.board.walls.includes(tile.local)
          )
            floor.add(tile.local)
        }
    state.board.game.cells.forEach((cell, k) => {
      if (
        cell.visibility === 'revealed' &&
        (!floor || floor.has(k)) &&
        !residents.includes(k) &&
        !state.board.walls.includes(k)
      )
        ground.add(this.global(k))
    })
    return ground
  }

  /** Enter on the near side and let the local board handle the rest of the interaction. */
  entry(state: StoryViewState, target: number): readonly number[] | null {
    const pos = this.trail.position ?? this.base
    const ground = this.crossing(state)
    const goal = this.global(target)
    const candidates = ground.has(goal) ? [goal] : steps(goal).filter((i) => ground.has(i))
    const path = candidates
      .flatMap((i) => {
        const leg = hike(pos, i, (n) => ground.has(n) || (this.outsideAt(n) && this.trail.safe(n)))
        return leg ? [leg] : []
      })
      .sort((a, b) => a.length - b.length)[0]
    if (!path) return null
    // The route may cross one island and then leave it again. Resume local logic on the last bank.
    const lastOutside = path.findLastIndex((n) => !ground.has(n))
    return lastOutside < 0 ? null : path.slice(0, lastOutside + 2)
  }
  /** A road's actual cell is authoritative, including the one-way return track. */
  gate(i: number): Passage | undefined {
    return this.gates.get(i)
  }
  /** Exclude the current position of each roaming animal, not its old trail. */
  outsideAt(i: number): boolean {
    if (this.occupants.has(i)) return false
    const t = this.last[i]
    if (t?.decor && t.decor !== 'empty') return false
    if (t?.plot?.shop?.trade === 'cottage' && !this.keys) return false
    return this.available(i) && !this.population?.at(i)
  }
  /** Sight and story barriers never move with an animal. */
  available(i: number): boolean {
    return !!this.visible[i] && !this.gates.has(i) && !this.barriers.has(i)
  }
  /** Movement, combat and renderer all use the same population. */
  get wildlife(): Ecology {
    return this.population!
  }
  /** Only nearby, visible posts can hit a wild animal. The traveler gets no kill credit. */
  defendTown(): readonly import('../types/wildlife.js').GuardShot[] {
    const frame = this.frame!
    const shots = guardVolley(
      this.land,
      this.wildlife.members,
      (i) =>
        this.available(i) && this.trail.safe(i) && span(frame.player, i) <= 24 && !!frame.tiles[i],
    )
    if (!shots.length) return shots
    for (const shot of shots) this.wildlife.repel(shot.animal)
    this.trail.wildlife = this.wildlife.save()
    this.frame = { ...frame, world: { ...frame.world!, animals: this.present(), changed: [] } }
    return shots
  }
  /** Advance the simulation without reconstructing the story scene or resetting the camera. */
  wander(inView: (n: number) => boolean): readonly Animal[] {
    const f = this.frame!
    const world = f.world!
    const pop = this.wildlife
    pop.tick(
      f.player,
      (n) => !this.gates.has(n) && span(f.player, n) <= 32 && this.trail.safe(n),
      inView,
      this.alertId === null ? undefined : new Set([this.alertId]),
    )
    this.trail.wildlife = pop.save()
    const animals = this.present()
    this.frame = { ...f, world: { ...world, animals, changed: [] } }
    return animals
  }
  /** Rebuild the four garden plots at most once per growth cycle. */
  mature(now: number): FieldTile[] {
    if (!this.planted.length) return []
    const changed: FieldTile[] = []
    for (const [i, p] of this.land.lots) {
      const t = this.last[i]
      if (
        p.garden === undefined ||
        t?.sprout !== 'growing' ||
        ripeness(this.planted[p.garden] ?? 0, now) !== 'ready'
      )
        continue
      const ready: FieldTile = { ...t, sprout: 'ready' }
      this.last[i] = ready
      changed.push(ready)
    }
    return changed
  }

  /** Exclude unseen individuals and show an immutable snapshot to the view. */
  present(): Animal[] {
    return this.wildlife.members
      .filter((a) => a.hp && this.available(a.position))
      .map((a) => ({
        ...a,
        activity: a.id === this.alertId ? 'alert' : a.activity,
        name: beastLabel(this.language, a),
      }))
  }
  /** Both footsteps and patrols can start pursuit. Stay on surveyed, passable ground. */
  hunt(walked: number, p = this.trail.position, id?: number): Contact | null {
    if (p === null) return null
    for (const d of this.frame?.world?.animals ?? []) {
      if (
        (id !== undefined && d.id !== id) ||
        d.rest ||
        (d.id !== 55 &&
          !d.hostile &&
          this.wildlife.members.some(
            (b) => b.hp && hunts(d.beast, b.beast) && span(d.position, b.position) < 4,
          ))
      )
        continue
      const contact = pursue(d, p, walked, (n) => {
        const tile = this.tile(n)
        return (
          this.outsideAt(n) &&
          this.trail.safe(n) &&
          !!tile &&
          !tile.site &&
          !tile.plot &&
          !tile.bridge &&
          !this.land.caches.has(n) &&
          !tile.icon
        )
      })
      if (contact) return contact
    }
    return null
  }
  /** Intercept the movement part of any operation before granting its remote effect.
   * A targeted strike takes priority only once its actual attack square is reached. */
  intercept(
    path: readonly number[],
    target?: Animal,
  ): { path: readonly number[]; contact: Contact } | null {
    if (this.alertId !== null) return null
    const end = path.length - (target ? 1 : 0)
    for (let step = 1; step < end; step++) {
      // A committed run is audible from its first footstep. Short careful moves stay quieter.
      const contact = this.hunt(path.length - 1, path[step]!)
      if (target && contact?.animal.id === target.id) continue
      if (contact) return { path: path.slice(0, step + 1), contact }
    }
    return null
  }
  /** Reserve a meeting spot even when the district has no mounted character models. */
  neighborCell(id: number): number | undefined {
    const person = this.frame?.world?.residents?.[id]
    if (!person) return
    for (const [cell, who] of this.occupants) if (who === id) return cell
    // The far endpoint is also the resting pose used with reduced motion.
    const [ax, az, bx, bz] = person.routine
    const rest = index(bx, bz)
    for (const i of [rest, index(ax, az), ...steps(rest)]) {
      const tile = this.tile(i)
      if (
        tile?.plot?.city !== this.active.id ||
        tile.plot.shop ||
        tile.icon ||
        i === this.frame?.player ||
        !this.trail.safe(i) ||
        !this.outsideAt(i)
      )
        continue
      this.occupants = new Map(this.occupants).set(i, id)
      return i
    }
    return
  }
  /** Never stand inside a creature or route through its square. */
  approach(state: StoryViewState, d: Animal): TrailAction | null {
    return this.beside(state, d.position, true)
  }
  /** Use an open adjacent tile to talk or attack without crossing the occupant. */
  beside(state: StoryViewState, target: number, attack = false): TrailAction | null {
    return (
      steps(target)
        .flatMap((n) => {
          if (!this.trail.safe(n) || this.population?.at(n) || (attack && this.land.cells[n]?.plot))
            return []
          const a = this.plan(state, n, false)
          return a?.action === 'walk' ? [a] : []
        })
        .sort((a, b) => a.path.length - b.path.length)[0] ?? null
    )
  }
  /** Flags belonging to the local board must count once at a trail clue. */
  borderFlags(center: number): number {
    return this.land
      .around(center)
      .filter((i) => this.tile(i)?.place === this.active.id && this.tile(i)?.kind === 'flag').length
  }

  /** Return just the closed local neighbours after a successful chord. */
  border(center: number): number[] {
    const around = this.land.around(center)
    return around.flatMap((i) => {
      const t = this.tile(i)
      return t?.kind === 'closed' && t.place === this.active.id && t.local !== undefined
        ? [t.local]
        : []
    })
  }

  /** Return a legal approach through known local ground, followed by the outdoor segment. */
  plan(state: StoryViewState, i: number, secondary: boolean): TrailAction | null {
    if (
      !this.outsideAt(i) ||
      state.run?.phase === 'fallen' ||
      (state.run?.floor === 0 && !state.run.practicedReveal)
    )
      return null
    const start = this.trail.position ?? this.base
    const ground = this.crossing(state)
    return this.trail.plan(
      start,
      i,
      secondary,
      (n) => this.outsideAt(n),
      (n) => ground.has(n),
      secondary ? this.border(i).length : 0,
      secondary ? this.borderFlags(i) : 0,
    )
  }
  /** Keep the public terrain snapshot available for in-place wildlife encounters. */
  get terrain(): FieldFrame {
    return this.frame!
  }
  /** Resolve an interaction against the exact terrain projected into the frame. */
  get exploration(): Trail {
    return this.trail
  }

  /** Cache only the last public landscape. The shallow copy keeps local boards, quest pins and
   * beams out of the cache. A new discovery, changed shop or moved flag invalidates it. */
  private groundTiles(state: StoryViewState): FieldTile[] {
    const trail = this.trail,
      l = state.language,
      scene = state.board.scene
    const house = state.progress.hero?.house ?? cottage
    const wharf = keelRoute(state.progress.hero?.keel)
    const home = hasCottage(state.progress)
    this.keys = home
    this.planted = home && scene.id === 'reed-camp' ? house.planted : []
    const clock = Date.now()
    const interior =
      trail.position === null ? undefined : this.land.cells[trail.position]?.plot?.shop
    const currentDoor =
      trail.position !== null && interior?.inside.has(trail.position) ? interior.door : null
    const key = JSON.stringify([
      this.footprint,
      this.active.id,
      l,
      currentDoor,
      [...this.gates.keys()],
      wharf,
      home,
      house.extended,
      house.decor,
      house.planted.map((t) => ripeness(t, clock)),
    ])
    const previous = this.outdoorMemory
    const memory = state.progress.trail
    const reuse = key === this.outdoorKey
    if (reuse && previous === memory) return this.outdoor.slice()
    const dirty = reuse && previous && memory ? outdoorChanges(this.land, previous, memory) : null
    this.outdoorMemory = memory
    if (dirty?.size === 0) return this.outdoor.slice()
    const tiles = dirty ? this.outdoor : []
    const lit = new Map(this.land.sites.map((site) => [site.id, trail.solved(site)]))
    const ground = dirty ? [...dirty].map((i) => this.land.cells[i]) : this.land.cells
    for (const c of ground) {
      if (!c || c.place || !this.visible[c.i] || (this.barriers.has(c.i) && !this.gates.has(c.i)))
        continue
      const { i, site, plot } = c
      const shop = plot?.shop
      const counter = shop?.counters.find((c) => c.merchant === i)
      const indoors = !!shop && trail.position !== null && shop.inside.has(trail.position)
      const furnishing =
        shop?.trade === 'cottage' ? alcoves.indexOf(c.i - index(shop.x, shop.z)) : -1
      const partition =
        shop?.trade === 'cottage' && !house.extended && c.z === shop.z - 2 && shop.inside.has(i)
      const tint =
        plot?.surface === 'floor'
          ? c.z % 2
            ? '#b67746'
            : '#c98c54'
          : plot?.surface === 'cobbles'
            ? '#c8b59e'
            : plot?.surface === 'brick'
              ? '#dec197'
              : plot?.surface === 'boards'
                ? c.z % 2
                  ? '#d4ae82'
                  : '#cba477'
                : plot
                  ? '#9db56e'
                  : c.tint
      const closed = this.land.covered.has(i) && !trail.revealed.has(i)
      const bridge = c.bridge || trail.deck(i)
      const kind = bridge ? 'bridge' : trail.flags.has(i) ? 'flag' : closed ? 'closed' : 'open'
      const lamp = site?.id === 'lights' ? trail.lights : trail.winches
      const reward = site?.reward === i && !trail.opened.has(i)
      const cache = !trail.opened.has(i) ? this.land.caches.get(i) : undefined
      const block = this.gates.get(i)
      const guard =
        block?.from === 'camp' || block?.to === 'northwest-bridge' || block?.to === 'quarry-yard'
      let tile: FieldTile = {
        ...c,
        ...(plot?.elevation ? { rise: (c.rise ?? 0) + plot.elevation } : {}),
        tint,
        ...(partition
          ? { decor: 'partition' as const }
          : furnishing >= 0
            ? { decor: house.decor[furnishing]! }
            : {}),
        ...(home && plot?.garden !== undefined
          ? { sprout: ripeness(house.planted[plot.garden] ?? 0, clock) }
          : {}),
        ...(shop && i === shop.door && !indoors ? { title: buildingName(l, shop.trade) } : {}),
        ...(wharf &&
        (i === index(83, 55) || counter?.trade === 'fisher' || counter?.trade === 'boatshop')
          ? { wharf }
          : {}),
        ...(counter && indoors ? { title: counterName(l, counter) } : {}),
        kind,
        number: closed ? 0 : (this.land.nearby.get(i) ?? 0),
        ...(closed ? { frontier: steps(i).some((n) => trail.safe(n)) } : {}),
        ...(trail.triggered.has(i) ? { mark: 'triggered' } : {}),
        ...(site && c.station !== undefined
          ? { lit: !!(lamp & (1 << c.station)), title: siteName(l, site) }
          : {}),
        ...(reward && !lit.get(site.id)
          ? { icon: 'sealed-chest', tip: message(l, 'field.sealed') }
          : cache || reward || (indoors && shop.chest === i && !trail.opened.has(i))
            ? { icon: 'treasure' }
            : {}),
        ...(block
          ? {
              icon: guard ? 'watch' : 'debris',
              title: guard ? patrolName(l, block.to) : worldSceneName(l, block.to),
            }
          : {}),
      }
      if (trail.deck(i))
        tile = { i, x: c.x, z: c.z, kind: 'bridge', number: 0, bridge: { vertical: true } }
      tiles[i] = tile
    }
    this.outdoorKey = key
    this.outdoor = tiles
    return tiles.slice()
  }

  /** A single nearby, visible object can invite experimentation. Never expose a covered solution. */
  private curiosity(tiles: readonly FieldTile[], player: number): FieldFrame['hint'] {
    const { trail, language: l } = this
    if (tiles[player]?.plot?.shop) return
    for (const [j, p] of windShrines.entries()) {
      if (trail.mirrors[j] !== p.initial) continue
      const tile = p.mirrors
        .filter((n) => tiles[n]?.icon === 'reflector' && span(n, player) <= 5)
        .sort((a, b) => span(a, player) - span(b, player))[0]
      if (tile !== undefined) return { tile, key: 'sun-' + j, text: message(l, 'field.sunNote') }
    }
    for (const s of this.land.sites) {
      if (trail.opened.has(s.reward) || trail.solved(s)) continue
      if (s.id === 'quarry') {
        const cells = [...s.claims]
        if (cells.some((n) => trail.flags.has(n) || trail.revealed.has(n))) continue
        const tile = cells.find((n) => tiles[n]?.kind === 'closed' && span(n, player) <= 4)
        if (tile !== undefined) return { tile, key: s.id, text: message(l, 'field.mineHint') }
      } else {
        if (s.id === 'lights' ? trail.lights !== 25 : trail.winches !== 0) continue
        const tile = s.stations.find((n) => tiles[n]?.kind === 'open' && span(n, player) <= 4)
        if (tile !== undefined)
          return {
            tile,
            key: s.id,
            text: s.id === 'lights' ? message(l, 'field.lightHint') : message(l, 'field.ferryHint'),
          }
      }
    }
    return
  }

  /** Overlay every remembered board and only the public side of each face-down stone. */
  project(state: StoryViewState, root: HTMLElement): FieldFrame {
    const local = storyField(state, root),
      l = state.language
    const scene = state.board.scene
    this.active = scene
    this.language = l
    this.base = this.global(local.player)
    this.trail = new Trail(this.land, state.progress.trail)
    const trail = this.trail
    trail.health = state.run?.health ?? trail.health
    this.fog(state)
    if (trail.position !== null && this.barriers.has(trail.position)) trail.position = null
    const points: MapPoint[] = []
    this.gates.clear()
    for (const link of this.land.passages) {
      if (!this.seen.has(link.from)) continue
      const open = canCross(link, state.progress)
      if (link.from !== scene.id) continue
      if (!open && link.from !== 'awakening' && link.from !== 'trail') {
        const block = link.path.find(
          (i) => !this.land.cells[i]?.place && !this.land.cells[i]?.bridge,
        )
        if (block !== undefined && this.visible[block]) {
          this.gates.set(block, link)
        }
      }
    }
    const tiles = this.groundTiles(state)
    const memory = state.progress.world
    const key = memory ? JSON.stringify([memory.revision, memory.scenes]) : ''
    if (key !== this.memoriesKey) {
      this.memoriesKey = key
      this.memories = memory ? storyWorldScenes(memory) : []
    }
    const remembered = this.memories
    for (const s of STORY_ATLAS_SCENES) {
      const goal = this.centers.get(s.id)!
      const current = scene.id === s.id,
        unlocked = this.seen.has(s.id)
      if (!unlocked) continue
      points.push({
        id: s.id,
        x: goal % width,
        z: Math.floor(goal / width),
        name: worldSceneName(l, s.id),
        goal,
        camp: isRegionalCamp(s.id),
        unlocked,
        current,
      })
      if (current) continue
      const saved = remembered.find((m) => m.board.scene.id === s.id)
      const board = saved?.board ?? buildStoryBoard(s)
      board.game.cells.forEach((cell, n) => {
        const i = globalCell(s, n),
          ground = this.land.cells[i]
        if (!ground || board.walls.includes(n)) return
        const bridge = s.bridge?.includes(n)
        const kind = bridge
          ? 'bridge'
          : cell.visibility === 'flagged'
            ? 'flag'
            : cell.visibility === 'hidden'
              ? 'closed'
              : 'open'
        tiles[i] = {
          ...ground,
          kind,
          number: cell.visibility === 'revealed' ? cell.adjacent : 0,
          ...(bridge ? { bridge: { vertical: false } } : {}),
        }
      })
    }
    for (const t of local.tiles) {
      if (t.kind === 'water' || (t.kind === 'rock' && t.icon !== 'barrier')) continue
      const i = this.global(t.i)
      if (
        isRegionalCamp(scene.id) &&
        t.icon &&
        ['shop', 'professions', 'missions', 'achievements', 'equipment'].includes(t.icon)
      ) {
        tiles[i] = {
          i,
          x: i % width,
          z: Math.floor(i / width),
          local: t.i,
          place: scene.id,
          kind: 'open',
          number: 0,
          tint: '#dfc397',
        }
      } else
        tiles[i] = {
          ...t,
          rise: this.land.cells[i]?.rise ?? 0,
          i,
          x: i % width,
          z: Math.floor(i / width),
          local: t.i,
          place: scene.id,
        }
    }
    const sights = new Map<number, import('../types/countryside.js').SightKind>()
    for (const [goal, s] of this.land.caches) {
      const i = index(s.x, s.z)
      if (!this.available(i)) continue
      sights.set(i, s.kind)
      points.push({
        id: 'sight-' + s.kind,
        x: s.x,
        z: s.z,
        name: sightName(l, s.kind),
        goal,
        camp: false,
        current: false,
        unlocked: true,
        sight: s.kind,
      })
    }
    for (const s of this.land.sites) {
      if (!this.available(s.center)) continue
      points.push({
        id: s.id,
        x: s.center % width,
        symbol: s.id,
        z: Math.floor(s.center / width),
        name: siteName(l, s),
        camp: false,
        unlocked: true,
        current: false,
        goal: s.id === 'ferry' ? index(64, 43) : s.id === 'quarry' ? s.reward : s.center,
      })
      for (const i of s.deck)
        if (trail.deck(i))
          tiles[i] = {
            i,
            x: i % width,
            z: Math.floor(i / width),
            kind: 'bridge',
            number: 0,
            bridge: { vertical: true },
          }
    }
    for (const [j, p] of windShrines.entries()) {
      if (!this.available(p.source)) continue
      const mask = trail.mirrors[j]!
      projectLight(
        tiles,
        p,
        mask,
        sunlight(
          p,
          mask,
          (i) => tiles[i]?.kind === 'open' && tiles[i]?.rise === tiles[p.source]?.rise,
        ),
        l,
      )
    }
    for (const b of buildings) {
      if (!this.seen.has(b.city) || !tiles[b.door]) continue
      points.push({
        id: b.city + '-' + b.trade,
        x: b.x,
        z: b.z,
        name: buildingName(l, b.trade),
        symbol: b.trade,
        camp: false,
        unlocked: true,
        current: false,
        goal: b.door,
      })
    }
    for (const s of waters) {
      const i = s.cell,
        tile = tiles[i]
      if (!tile || !this.visible[i]) continue
      const name = label(l, s.id)
      tiles[i] = { ...tile, icon: 'angling', heading: s.facing, title: name }
      points.push({
        id: 'pool-' + s.id,
        symbol: 'fish',
        name,
        x: tile.x,
        z: tile.z,
        camp: false,
        unlocked: true,
        current: trail.position === i,
        goal: i,
      })
    }
    this.population ??= new Ecology(this.land, trail.wildlife, trail.revealed)
    // Populate nearby habitats before the fog lifts. Rendering and combat still require visibility.
    const footing = trail.position ?? this.base
    const nearby = new Set<PlaceId>()
    for (const [area, center] of this.centers) if (span(center, footing) <= 48) nearby.add(area)
    this.population.enter(nearby, footing, (i) => !this.gates.has(i))
    trail.wildlife = this.population.save()
    const animals = this.present()
    const targets = bearings(state, this.land, this.open)
    for (const target of targets) {
      const t = tiles[target.i]
      if (!t || t.icon || t.kind === 'flag' || t.kind === 'rock' || t.plot?.shop) continue
      const road =
        this.open.find((r) => r.path.includes(t.i)) ??
        this.land.passages.find((r) => r.from === this.active.id && this.global(r.start) === t.i)
      if (!road && t.kind !== 'closed' && t.kind !== 'open') continue
      const next = road?.path[road.path.indexOf(t.i) + 1]
      const direction =
        next === undefined ? 0 : Math.atan2(Math.floor(next / width) - t.z, (next % width) - t.x)
      tiles[t.i] = {
        ...t,
        icon: road ? 'waypost' : 'survey',
        heading: direction,
        title: road ? worldSceneName(l, road.to) : target.name,
      }
    }
    const changed: FieldTile[] = []
    // A completed ferry changes the chart even if the player stays in the same region.
    let redrawChart = this.frame?.world?.discovery !== this.footprint
    for (let i = 0; i < Math.max(tiles.length, this.last.length); i++) {
      const a = this.last[i],
        b = tiles[i]
      if (a === b) continue
      if (!a || !b || !!a.bridge !== !!b.bridge) redrawChart = true
      if (
        a &&
        b &&
        a.kind === b.kind &&
        a.tint === b.tint &&
        a.icon === b.icon &&
        a.title === b.title &&
        a.tip === b.tip &&
        a.local === b.local &&
        a.place === b.place &&
        a.rise === b.rise &&
        a.wharf === b.wharf &&
        a.decor === b.decor &&
        a.sprout === b.sprout &&
        a.heading === b.heading &&
        a.rays === b.rays &&
        a.frontier === b.frontier &&
        a.lit === b.lit &&
        a.scope === b.scope &&
        a.mark === b.mark &&
        a.number === b.number
      )
        tiles[i] = a
      else changed.push((b ?? a)!)
    }
    if (redrawChart) this.chartRevision++
    this.last = tiles
    const player = trail.position !== null && tiles[trail.position] ? trail.position : this.base
    const lesson =
      local.lesson === null || trail.position !== null ? null : this.global(local.lesson)
    const hint = lesson === null ? this.curiosity(tiles, player) : undefined
    this.frame = {
      ...(hint ? { hint } : {}),
      id: 'world',
      region: atlasRegionForScene(scene.id),
      width,
      height,
      tiles,
      player,
      lesson,
      world: {
        residents: neighbors(l),
        sights,
        animals,
        interior: tiles[player]?.plot?.shop?.inside.has(player)
          ? tiles[player]!.plot!.shop!.door
          : null,
        worn: state.progress.hero?.worn ?? [],
        targets,
        points,
        water: this.land.water,
        region: scene.id,
        changed,
        visible: this.visible,
        discovery: this.footprint,
        chartRevision: this.chartRevision,
      },
    }
    return this.frame
  }
}
