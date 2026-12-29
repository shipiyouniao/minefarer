import { dens, pursue } from '../game/wildlife.js'
import type { Contact, Den } from '../types/wildlife.js'
import { beastLabel } from './wildlife.js'
import { Countryside, globalCell, steps, hike } from '../game/countryside.js'
import { Trail, canCross, directions } from '../game/trail.js'
import { width, height, index, layout } from '../game/wild-country.js'
import { STORY_ATLAS_SCENES } from '../game/story-atlas.js'
import { buildStoryBoard, storyPath } from '../game/story.js'
import { campResidents, isRegionalCamp } from '../game/regional-camps.js'
import { storyWorldScenes } from '../game/story-checkpoint.js'
import type { StoryViewState, StoryScene } from '../types/story.js'
import type { FieldFrame, FieldTile, MapPoint } from '../types/field.js'
import type { PlaceId, Passage, Site, TrailAction } from '../types/countryside.js'
import type { Language } from '../types/localization.js'
import { tradeName } from './town.js'
import { bearings } from './world-objectives.js'
import { message } from '../i18n.js'
import { storyField } from './story-field.js'
import { worldSceneName } from './world-copy.js'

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

/** The public frame is sparse and remains valid until the next completed action. */
export class WorldField {
  readonly land = new Countryside()
  private trail = new Trail(this.land)
  private visible = new Uint8Array(width * height)
  private footprint = ''
  private chartRevision = 0
  private last: FieldTile[] = []
  private frame: FieldFrame | null = null
  private seen = new Set<PlaceId>()
  private active: StoryScene = STORY_ATLAS_SCENES[0]!
  private base = 0
  private readonly centers = new Map<PlaceId, number>()
  private readonly limits = new Set<number>()
  private readonly gates = new Map<number, Passage>()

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
    const key = [...seen].sort().join('/')
    if (key === this.footprint) return
    this.footprint = key
    this.seen = seen
    this.visible.fill(0)
    for (const id of seen) {
      const r = id === 'camp' || id === 'reed-camp' ? 22 : id.startsWith('quarry-') ? 17 : 15
      discover(this.visible, this.centers.get(id)!, r)
    }
    for (const route of this.land.passages)
      if (seen.has(route.from) && seen.has(route.to)) {
        for (const i of route.path) discover(this.visible, i, 10)
      }
    if (seen.size === STORY_ATLAS_SCENES.length) {
      this.visible.fill(1)
      return
    }
    for (const site of this.land.sites) {
      const region =
        site.id === 'quarry' ? 'quarry-passage' : site.id === 'lights' ? 'camp' : 'old-ferry'
      if (seen.has(region)) discover(this.visible, site.center, 10)
    }
    for (const s of STORY_ATLAS_SCENES) {
      if (seen.has(s.id)) continue
      const [x, z] = layout[s.id]
      for (let y = z - 7; y <= z + 7; y++) this.visible.fill(0, index(x - 8, y), index(x + 9, y))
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
  /** Only allow selecting already discovered destinations for automatic routing. */
  route(to: PlaceId, state: StoryViewState): Passage[] {
    return this.seen.has(to) ? directions(this.land, this.active.id, to, state.progress) : []
  }
  /** A road's actual cell is authoritative, including the one-way return track. */
  gate(i: number): Passage | undefined {
    return this.gates.get(i)
  }
  /** Outside markers cannot open a new destination without its storyline gate. */
  outsideAt(i: number): boolean {
    return !!this.visible[i] && !this.tile(i)?.den && !this.limits.has(i) && !this.gates.has(i)
  }
  /** Use the last reachable story cell as the reversible point of entry. */
  back(): readonly number[] | null {
    if (this.trail.position === null) return []
    const path = hike(
      this.trail.position,
      this.base,
      (i) => i === this.base || (this.outsideAt(i) && this.trail.safe(i)),
    )
    return path
  }
  /** A keyboard-accessible alternative to clicking a moving model. */
  nearby(city: PlaceId): Den | undefined {
    return this.frame?.world?.animals.find((d) => d.area === city)
  }
  /** Only chase after an ordinary outdoor walk. Stay on surveyed, passable ground. */
  hunt(walked: number): Contact | null {
    const p = this.trail.position
    if (p === null || !walked) return null
    for (const d of this.frame?.world?.animals ?? []) {
      const contact = pursue(d, p, walked, (n) => {
        const tile = this.tile(n)
        return (
          this.outsideAt(n) &&
          this.trail.safe(n) &&
          !!tile &&
          !tile.site &&
          !tile.plot &&
          !tile.den &&
          !tile.icon
        )
      })
      if (contact) return contact
    }
    return null
  }
  /** Never stand inside a creature or route through its square. */
  approach(state: StoryViewState, d: Den): TrailAction | null {
    return (
      steps(d.home)
        .flatMap((n) => {
          if (!this.trail.safe(n) || this.tile(n)?.den) return []
          const a = this.plan(state, n, false)
          return a?.action === 'walk' ? [a] : []
        })
        .sort((a, b) => a.path.length - b.path.length)[0] ?? null
    )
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
    const plot = this.land.cells[i]?.plot
    if (plot && state.board.scene.id === plot.city && !secondary) {
      const residents = campResidents(
        state.progress,
        !!state.campaign?.stages.find((s) => s.id === 'tower-relay')?.cleared,
      )
      const route = hike(start, i, (n) => {
        const tile = this.land.cells[n]
        if (tile?.place === plot.city && tile.local !== undefined)
          return !residents.includes(tile.local)
        return this.outsideAt(n) && this.trail.safe(n)
      })
      return route ? { path: route, action: 'walk', destination: i } : null
    }
    const direct = this.trail.plan(start, i, secondary, (n) => this.outsideAt(n))
    if (direct || this.trail.position !== null) return direct
    const choices: TrailAction[] = []
    for (const c of state.board.game.cells.keys()) {
      if (state.board.game.cells[c]?.visibility !== 'revealed' || state.board.walls.includes(c))
        continue
      const g = this.global(c)
      if (!steps(g).some((n) => this.trail.safe(n))) continue
      const path = storyPath(state.board, state.player, c)
      if (!path) continue
      const leg = this.trail.plan(g, i, secondary, (n) => this.outsideAt(n))
      if (!leg) continue
      choices.push({ ...leg, path: [...path.map((n) => this.global(n)), ...leg.path.slice(1)] })
    }
    return choices.sort((a, b) => a.path.length - b.path.length)[0] ?? null
  }
  /** Return to the same story foothold even if a different side of a clearing was used to leave. */
  returnPath(state: StoryViewState): readonly number[] | null {
    if (this.trail.position === null) return []
    const direct = this.back()
    if (direct) return direct
    const keys = new Set(
      state.board.game.cells.flatMap((c, i) =>
        c.visibility === 'revealed' && !state.board.walls.includes(i) ? [this.global(i)] : [],
      ),
    )
    return hike(
      this.trail.position,
      this.base,
      (n) => keys.has(n) || (this.outsideAt(n) && this.trail.safe(n)),
    )
  }
  /** Resolve an interaction against the exact terrain projected into the frame. */
  get exploration(): Trail {
    return this.trail
  }

  /** Overlay every remembered board and only the public side of each face-down stone. */
  project(state: StoryViewState, root: HTMLElement): FieldFrame {
    const local = storyField(state, root),
      l = state.language
    const scene = state.board.scene
    this.active = scene
    this.base = this.global(local.player)
    this.trail = new Trail(this.land, state.progress.trail)
    const trail = this.trail
    trail.health = state.run?.health ?? trail.health
    this.fog(state)
    if (trail.position !== null && !this.visible[trail.position]) trail.position = null
    const tiles: FieldTile[] = []
    const roads: (readonly number[])[] = []
    const points: MapPoint[] = []
    this.limits.clear()
    this.gates.clear()
    for (const link of this.land.passages) {
      if (!this.seen.has(link.from)) continue
      const open = canCross(link, state.progress)
      if (this.seen.has(link.to) && open) roads.push(link.path)
      if (link.from !== scene.id) continue
      const door = link.path[0]!
      this.gates.set(door, link)
      if (!open && link.from !== 'awakening' && link.from !== 'trail') {
        const block = link.path.find(
          (i) => !this.land.cells[i]?.place && !this.land.cells[i]?.bridge,
        )
        if (block !== undefined && this.visible[block]) {
          this.gates.set(block, link)
          this.limits.add(block)
        }
      }
    }
    const remembered = state.progress.world ? storyWorldScenes(state.progress.world) : []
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
          ...(i === goal ? { title: worldSceneName(l, s.id), icon: 'stage' } : {}),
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
        tiles[i] = { ...t, i, x: i % width, z: Math.floor(i / width), local: t.i, place: scene.id }
    }
    const lit = new Map(this.land.sites.map((site) => [site.id, trail.solved(site)]))
    for (const c of this.land.cells) {
      if (!c || c.place || !this.visible[c.i]) continue
      const { i, site, plot } = c
      const shop = plot?.shop
      const indoors = !!shop && trail.position !== null && shop.inside.has(trail.position)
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
      const reward = site && lit.get(site.id) && site.reward === i && !trail.opened.has(i)
      const block = this.gates.get(i)
      const guard =
        block?.from === 'camp' || block?.to === 'northwest-bridge' || block?.to === 'quarry-yard'
      let tile: FieldTile = {
        ...c,
        tint,
        ...(shop && ((i === shop.door && !indoors) || (i === shop.merchant && indoors))
          ? { title: tradeName(l, shop.trade) }
          : {}),
        kind,
        number: closed ? 0 : (this.land.nearby.get(i) ?? 0),
        ...(closed ? { frontier: steps(i).some((n) => trail.safe(n)) } : {}),
        ...(trail.triggered.has(i) ? { mark: 'triggered' } : {}),
        ...(site && c.station !== undefined
          ? { lit: !!(lamp & (1 << c.station)), title: siteName(l, site) }
          : {}),
        ...(reward ? { icon: 'treasure', title: siteName(l, site) } : {}),
        ...(block ? { icon: guard ? 'watch' : 'debris', title: worldSceneName(l, block.to) } : {}),
      }
      if (trail.deck(i))
        tile = { i, x: c.x, z: c.z, kind: 'bridge', number: 0, bridge: { vertical: true } }
      tiles[i] = tile
    }
    for (const s of this.land.sites) {
      if (!this.visible[s.center]) continue
      points.push({
        id: s.id,
        x: s.center % width,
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
    const animals: Den[] = []
    if (scene.id !== 'awakening')
      for (const d of dens) {
        const tile = tiles[d.home]
        if (
          !tile ||
          !this.seen.has(d.area) ||
          state.progress.hero?.clearedDens?.includes(d.home) ||
          tile.plot ||
          tile.place ||
          tile.icon ||
          tile.site ||
          tile.kind !== 'open' ||
          trail.position === d.home
        )
          continue
        tiles[d.home] = { ...tile, den: d, title: beastLabel(l, d) }
        animals.push(d)
      }
    const changed: FieldTile[] = []
    // A completed ferry changes the chart even if the player stays in the same region.
    // Immutable paths let us compare the two sets of open roads by reference.
    const previous = this.frame?.world
    let redrawChart =
      previous?.discovery !== this.footprint ||
      previous.roads.length !== roads.length ||
      roads.some((path, n) => path !== previous.roads[n])
    for (let i = 0; i < Math.max(tiles.length, this.last.length); i++) {
      const a = this.last[i],
        b = tiles[i]
      if (!a && !b) continue
      if (!a || !b || !!a.bridge !== !!b.bridge) redrawChart = true
      if (
        a &&
        b &&
        a.kind === b.kind &&
        a.icon === b.icon &&
        a.title === b.title &&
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
    const lesson = local.lesson === null ? null : this.global(local.lesson)
    this.frame = {
      id: 'world',
      width,
      height,
      tiles,
      player,
      lesson,
      world: {
        animals,
        interior: tiles[player]?.plot?.shop?.inside.has(player)
          ? tiles[player]!.plot!.shop!.door
          : null,
        worn: state.progress.hero?.worn ?? [],
        targets: bearings(state, this.land),
        points,
        water: this.land.water,
        roads,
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
