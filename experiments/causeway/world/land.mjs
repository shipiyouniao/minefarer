import { STORY_ATLAS_SCENES } from '../../../.native/app/game/story-atlas.js'
import { ATLAS_ROUTES } from '../../../.native/app/game/atlas-catalog.js'
import { atlasRegionForScene } from '../../../.native/app/game/atlas-regions.js'
import { worldSceneName } from '../../../.native/app/ui/world-copy.js'
import { buildStoryBoard } from '../../../.native/app/game/story.js'
import { act, neighbors, chordTargets } from '../../../.native/app/game/engine.js'
import { revealDungeon } from '../../../.native/app/game/dungeon-reveal.js'
import { secondaryBoardAction } from '../../../.native/app/ui/board-actions.js'
import { width, height, index, hash, river, wilderness, groundTone } from './terrain.mjs'
import { sites, prepareSite, updateSite } from './sites.mjs'
export { width, height, index, size, chunk } from './terrain.mjs'

const layout = {
  'upstream-steps': [18, 59, 1, 5],
  'split-bank': [45, 55, 5, 3],
  'old-ferry': [51, 31, 5, 3],
  'driftwood-bank': [81, 17, 4, 5],
  'reed-camp': [78, 46, 5, 4],
  'blockade-pass': [101, 65, 5, 4],
  'northwest-bridge': [132, 60, 5, 5],
  'tower-landing': [184, 49, 4, 3],
  'north-road': [166, 80, 2, 4],
  camp: [134, 89, 4, 3],
  approach: [107, 98, 6, 2],
  trail: [83, 119, 6, 5],
  awakening: [53, 122, 3, 3],
  'quarry-yard': [185, 100, 4, 2],
  'quarry-passage': [159, 119, 3, 2],
  'quarry-machine': [130, 120, 4, 1],
}
// Find a route through the actual landforms, without imposing a road on them.
function search(start, finish, adjacent, allowed) {
  const prev = new Map([[start, null]]),
    queue = [start]
  for (const i of queue) {
    if (finish(i)) {
      const result = []
      for (let n = i; n !== null; n = prev.get(n)) result.push(n)
      return result.reverse()
    }
    for (const next of adjacent(i))
      if (!prev.has(next) && allowed(next)) {
        prev.set(next, i)
        queue.push(next)
      }
  }
  return null
}

export class Overworld {
  constructor() {
    this.width = width
    this.height = height
    this.places = new Map()
    this.tiles = []
    this.water = new Set()
    this.blocked = new Set()
    this.routes = []
    this.signs = []
    this.chests = new Set()
    this.taken = new Set()
    this.sites = sites()
    this.health = 3
    this.game = {
      config: { width, height },
      phase: 'playing',
      cells: new Array(width * height),
      safeMarks: [],
    }
    this.triggered = new Set()
    this.effects = []
    for (const scene of STORY_ATLAS_SCENES) {
      const [x, z, ax, az] = layout[scene.id],
        w = scene.rows[0].length,
        h = scene.rows.length
      const board = buildStoryBoard(
        scene,
        (scene.mechanisms || []).map((m) => m.index),
      )
      // Start with the through paths explored. Side pockets retain the original mine puzzles.
      const surveyed = {
        awakening: [31, 32, 33],
        approach: [21, 22, 23],
        'quarry-yard': [40],
        'quarry-passage': [39, 40],
        'quarry-machine': [21, 39, 40],
      }
      for (const n of surveyed[scene.id] || []) {
        const cell = board.game.cells[n]
        if (cell.mine || board.walls.includes(n)) throw Error('Invalid trail in ' + scene.id)
        cell.visibility = 'revealed'
      }
      const place = {
        id: scene.id,
        name: worldSceneName('zh', scene.id),
        region: atlasRegionForScene(scene.id),
        x,
        z,
        w,
        h,
        anchor: index(x + ax - (w >> 1), z + az - (h >> 1)),
        cells: [],
      }
      this.places.set(place.id, place)
      const marks = scene.rows.join('')
      for (let local = 0; local < marks.length; local++) {
        const gx = x + (local % w) - (w >> 1),
          gz = z + Math.floor(local / w) - (h >> 1),
          i = index(gx, gz)
        if (scene.water?.includes(local)) this.water.add(i)
        if (marks[local] === '#') continue
        const t = this.addTile(i, place)
        t.local = local
        if (scene.bridge?.includes(local)) t.bridge = { vertical: false }
        place.cells.push(t)
        this.game.cells[i] = { ...board.game.cells[local] }
        if (marks[local] === 'T') this.chests.add(i)
      }
    }
    this.seedLandscape()
    this.connect()
    for (const p of this.places.values()) {
      if (!this.safe(p.anchor)) throw Error('Invalid stop ' + p.id)
      this.tiles[p.anchor].stop = true
    }
    for (const [id, local] of [
      ['old-ferry', 23],
      ['split-bank', 36],
      ['blockade-pass', 37],
      ['driftwood-bank', 58],
    ]) {
      const t = this.places.get(id).cells.find((c) => c.local === local)
      if (!t || this.game.cells[t.i].mine) throw Error(id + ' treasure')
      this.chests.add(t.i)
    }
    for (const i of this.chests) this.updateChest(this.tiles[i])
    this.player = this.places.get('reed-camp').anchor
    this.respawn = this.player
  }
  nearest(x, z) {
    let best,
      score = Infinity
    for (const p of this.places.values()) {
      const d = (p.x - x) ** 2 + (p.z - z) ** 2
      if (d < score) {
        best = p
        score = d
      }
    }
    return best
  }
  addTile(i, place) {
    const x = i % width,
      z = Math.floor(i / width)
    const t = { x, z, i, place: place ?? this.nearest(x, z), tint: groundTone(x, z), kind: 'open' }
    this.tiles[i] = t
    this.game.cells[i] = { visibility: 'revealed', mine: false, adjacent: 0 }
    return t
  }
  seedLandscape() {
    const cells = this.game.cells
    for (let z = 0; z < height; z++)
      for (let x = 0; x < width; x++) {
        const i = index(x, z)
        if (this.tiles[i] || this.water.has(i)) continue
        const terrain = wilderness(x, z)
        if (!terrain) {
          if (river(x, z)) this.water.add(i)
          continue
        }
        const t = this.addTile(i)
        t.bridge = terrain.bridge
        // Vary the edge of each clearing with coherent patches of unexplored ground.
        const depth =
          Math.sin(x * 0.47 + z * 0.21) +
          Math.cos(z * 0.54 - x * 0.2) +
          Math.sin(z * 0.19 + x * 0.23) * 0.67
        if (!t.bridge && depth > 0.26 && Math.hypot(x - t.place.x, z - t.place.z) > 5.1) {
          cells[i].visibility = 'hidden'
          cells[i].mine =
            hash(x, z, 21) < 0.17 &&
            !neighbors(this.game.config, i).some((k) => this.tiles[k]?.local != null)
        }
      }
    // The quarry shelf undulates around a downhill-only ramp.
    for (let z = 100; z <= 111; z++) for (let x = 145; x <= 153; x++) this.addTile(index(x, z))
    for (let x = 113; x <= 172; x++) {
      const offset = Math.round(Math.sin((x - 149) * 0.22) * 1.7 + Math.sin((x - 149) * 0.47))
      for (let z = 103 + offset; z <= 107 + offset; z++) {
        const i = index(x, z)
        if (x === 149 || x === 150) {
          this.addTile(i).chute = true
          if (z === 104) this.blocked.add(i + '/' + (i + width))
        } else {
          delete this.tiles[i]
          delete cells[i]
        }
      }
    }
    for (const site of this.sites) {
      prepareSite(
        site,
        (x, z, ch) => {
          const i = index(x, z),
            t = this.addTile(i)
          this.water.delete(i)
          t.site = site
          cells[i].mine = ch === '*'
          cells[i].visibility = ch === 'o' ? 'revealed' : 'hidden'
        },
        (x, z) => {
          const i = index(x, z)
          this.water.add(i)
          delete this.tiles[i]
          delete cells[i]
        },
      )
      for (const [j, i] of site.stations.entries()) {
        const t = this.tiles[i]
        t.station = j
        t.lit = site.active.has(j)
      }
    }
    // Survey safe crossings through the existing terrain and leave the banks explorable.
    const origin = this.places.get('reed-camp').anchor
    const reachable = new Set([origin])
    for (const i of reachable)
      for (const n of this.steps(i))
        if (!cells[n].mine && this.tiles[n].station == null) reachable.add(n)
    this.tiles.forEach((t) => {
      if (
        t.station == null &&
        !reachable.has(t.i) &&
        (!cells[t.i].mine || !this.steps(t.i).some((n) => reachable.has(n)))
      ) {
        delete this.tiles[t.i]
        delete cells[t.i]
      }
    })
    const clear = (start, end) => {
      const path = search(
        start,
        (i) => i === end,
        (i) => this.steps(i),
        (i) => {
          const t = this.tiles[i]
          return (
            !cells[i].mine && t.station == null && (!t.site || cells[i].visibility === 'revealed')
          )
        },
      )
      if (!path) throw Error('No through ground ' + start + ' ' + end)
      for (const i of path) {
        cells[i].visibility = 'revealed'
        for (const n of this.steps(i)) {
          const t = this.tiles[n]
          if (t.local == null && !t.site && !cells[n].mine) cells[n].visibility = 'revealed'
        }
      }
    }
    for (const { from, to, oneWay } of ATLAS_ROUTES) {
      if (oneWay) {
        clear(this.places.get(from).anchor, index(149, 107))
        clear(index(149, 103), this.places.get(to).anchor)
      } else clear(this.places.get(from).anchor, this.places.get(to).anchor)
    }
    for (const s of this.sites) clear(this.tiles[s.start].place.anchor, s.start)
    clear(this.places.get('old-ferry').anchor, index(64, 31))
    const connected = new Set([origin])
    for (const i of connected)
      for (const n of this.steps(i))
        if (cells[n].visibility === 'revealed' && this.tiles[n].station == null) connected.add(n)
    this.tiles.forEach((t) => {
      const c = cells[t.i]
      if (!connected.has(t.i) && !t.bridge && !t.site && t.local == null) c.visibility = 'hidden'
      c.adjacent = neighbors(this.game.config, t.i).filter((i) => cells[i]?.mine).length
      t.kind = t.bridge ? 'bridge' : c.visibility === 'hidden' ? 'closed' : 'open'
    })
    this.reachable = connected
    this.tiles.forEach((t) => this.sync(t))
  }
  connect() {
    for (const route of ATLAS_ROUTES) {
      const from = this.places.get(route.from),
        to = this.places.get(route.to)
      const path = this.path(to.anchor, from.anchor)
      if (!path) throw Error('Missing connection: ' + from.id + ' to ' + to.id)
      this.routes.push({ from, to, path, oneWay: !!route.oneWay })
      const sign = (path, destination) => {
        const n = Math.min(6, path.length - 2),
          t = this.tiles[path[n]],
          b = this.tiles[path[n + 1]]
        this.signs.push({ t, destination, dx: b.x - t.x, dz: b.z - t.z })
      }
      sign(path, to)
      if (!route.oneWay) sign([...path].reverse(), from)
    }
  }
  sync(t) {
    const c = this.game.cells[t.i]
    t.kind = t.bridge
      ? 'bridge'
      : c.visibility === 'flagged'
        ? 'flag'
        : c.visibility === 'hidden'
          ? 'closed'
          : 'open'
    t.number = c.visibility === 'revealed' ? c.adjacent : 0
    t.mark = this.triggered.has(t.i)
      ? 'triggered'
      : this.game.safeMarks.includes(t.i)
        ? 'note'
        : null
    t.frontier = t.kind === 'closed' && this.steps(t.i).some((n) => this.reachable.has(n))
    this.updateChest(t)
  }
  updateChest(t) {
    t.icon = this.safe(t.i) && this.chests.has(t.i) && !this.taken.has(t.i) ? 'treasure' : null
  }
  safe(i) {
    return (
      this.tiles[i]?.station == null &&
      (this.tiles[i]?.kind === 'open' || this.tiles[i]?.kind === 'bridge')
    )
  }
  steps(i) {
    return [i - 1, i + 1, i - width, i + width].filter(
      (n) =>
        this.tiles[n] &&
        Math.abs(this.tiles[n].x - this.tiles[i].x) <= 1 &&
        !this.blocked.has(i + '/' + n),
    )
  }
  path(goal, start = this.player) {
    const dest = this.tiles[goal]
    if (!dest || dest.kind === 'flag') return null
    const approach = dest.kind === 'closed' || dest.station != null
    return search(
      start,
      (i) => i === goal || (approach && this.steps(i).includes(goal)),
      (i) => this.steps(i),
      (i) => this.safe(i),
    )
  }
  arrive(i) {
    if (!this.safe(i) || !this.steps(this.player).includes(i)) return false
    this.player = i
    const t = this.tiles[i]
    if (t.stop && ['camp', 'reed-camp'].includes(t.place.id)) {
      this.respawn = i
      this.health = 3
    }
    if (!t.icon) return true
    this.taken.add(i)
    this.updateChest(t)
    return true
  }
  targets(i) {
    return chordTargets(this.game, i)
  }
  secondary(i) {
    return this.triggered.has(i) ? null : secondaryBoardAction(this.game, i)
  }
  extendReach(changes) {
    const queue = new Set(
      [...changes]
        .map((t) => t.i)
        .filter((i) => this.safe(i) && this.steps(i).some((k) => this.reachable.has(k))),
    )
    for (const i of queue) {
      if (this.reachable.has(i)) continue
      this.reachable.add(i)
      for (const n of this.steps(i)) {
        if (this.safe(n)) queue.add(n)
        else changes.add(this.tiles[n])
      }
    }
  }
  operate(i) {
    const t = this.tiles[i]
    if (t?.station == null || t.site.done || !this.steps(this.player).includes(i)) return []
    const changed = new Set(updateSite(this, t.site, i))
    this.extendReach(changed)
    for (const tile of changed) this.sync(tile)
    return [...changed]
  }
  act(i, type) {
    const t = this.tiles[i]
    if (!t || this.triggered.has(i) || (t.site?.done && t.site.claims?.has(i) && t.kind === 'flag'))
      return false
    const before = this.game
    if (type === 'reveal') {
      if (t.kind !== 'closed' || !this.steps(this.player).includes(i)) return false
      if (before.cells[i].mine) {
        this.health--
        this.triggered.add(i)
        this.game = act(before, { type: 'flag', index: i })
      } else this.game = revealDungeon({ game: before, walls: [] }, i)
    } else if (type === 'flag' || type === 'mark-safe') this.game = act(before, { type, index: i })
    else return false
    if (before === this.game) return false
    const affected = new Set([i])
    this.opened = []
    this.game.cells.forEach((c, k) => {
      if (before.cells[k] === c) return
      const tile = this.tiles[k]
      if (c.visibility === 'revealed') {
        this.opened.push(tile)
        tile.kind = 'open'
      }
      affected.add(k)
      for (const j of this.steps(k)) affected.add(j)
    })
    const changes = new Set([...affected].map((n) => this.tiles[n]))
    this.extendReach(changes)
    this.effects = [...changes]
    for (const tile of this.effects) this.sync(tile)
    if (t.site?.claims?.has(i)) this.effects.push(...updateSite(this, t.site, i))
    return true
  }
}
