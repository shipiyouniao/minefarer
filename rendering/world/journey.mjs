import { Residents } from './residents.mjs'
import { lead } from './companion.mjs'
import { Wildlife } from './wildlife.mjs'
import { WorldView } from './view.mjs'
import { Valley, terrainHeight } from '../valley.mjs'
import { width, height, index, ladders } from './terrain.mjs'
import { clamp } from '../geometry.mjs'

/** Clamp both pointer panning and remote map jumps to the nearest discovered shore. */
export function cameraLimit(mask, x, z) {
  x = clamp(x, 0, width - 1)
  z = clamp(z, 0, height - 1)
  if (mask[index(Math.round(x), Math.round(z))]) return [x, z]
  // Most constrained pans stop within two squares of the player survey.
  // Search concentric square rings, keeping row-major ties identical to a full scan.
  const cx = Math.round(x),
    cz = Math.round(z)
  let best = Infinity,
    closest = Infinity,
    dx = 0,
    dz = 0
  const visit = (u, v) => {
    const i = index(u, v)
    if (!mask[i]) return
    const a = u - x,
      b = v - z,
      d = a * a + b * b
    if (d > best || (d === best && i >= closest)) return
    closest = i
    best = d
    dx = a
    dz = b
  }
  for (let r = 1; r < Math.max(width, height) && (r - 0.5) ** 2 <= best; r++) {
    const left = Math.max(0, cx - r),
      right = Math.min(width - 1, cx + r)
    for (let u = left; u <= right; u++) {
      if (cz >= r) visit(u, cz - r)
      if (cz + r < height) visit(u, cz + r)
    }
    for (let v = Math.max(0, cz - r + 1); v <= Math.min(height - 1, cz + r - 1); v++) {
      if (cx >= r) visit(cx - r, v)
      if (cx + r < width) visit(cx + r, v)
    }
  }
  const u = Math.max(0, 1 - 1.65 / Math.sqrt(best))
  return [x + dx * u, z + dz * u]
}

/** The authoritative journey receives public snapshots. It cannot resolve a mine or grant loot. */
export class Journey extends WorldView {
  constructor(canvas, labels, frame, notify) {
    super(canvas, labels, frame, notify)
    this.yaw = -0.12
    this.pitch = 55
    this.offset = -0.11
    this.first = true
    this.combat = new Wildlife(this)
    this.residents = new Residents(this)
  }
  draw(frame) {
    const old = this.view
    this.view = frame
    this.stream.land = frame
    const world = frame.world
    this.equip(world.worn)
    this.combat.sync(world.animals)
    this.combat.update(world.hunt, old.world.hunt)
    if (old.world.discovery !== world.discovery) {
      this.stream.invalidateFog(world.visible)
    }
    this.stream.invalidate(world.changed)
    const now = world.interior
    if (now !== old.world.interior) {
      for (const door of [now, old.world.interior]) {
        const building = frame.tiles[door]?.plot?.shop
        if (!building) continue
        this.stream.invalidate(
          [...building.inside, ...building.shell].map((i) => frame.tiles[i]).filter(Boolean),
        )
      }
    }
    const player = frame.tiles[frame.player]
    if (
      !this.motion &&
      (this.first ||
        (this.autoFollow &&
          Math.hypot(this.hero.position.x - player.x, this.hero.position.z - player.z) > 4))
    ) {
      this.focus.set(player.x, player.rise ?? 0, player.z)
      this.follow = this.autoFollow ?? true
    }
    if (this.first && (world.region === 'camp' || world.region === 'reed-camp')) {
      this.offset = world.interior !== null ? 0.42 : 0.69
      const room = frame.tiles[world.interior]?.plot?.shop
      if (room?.trade === 'cottage') this.pitch = 66
      if (room?.landing) {
        this.offset = 0.72
        this.pitch = 61
      }
      if (room)
        this.yaw =
          ({ south: 0, north: Math.PI, east: Math.PI / 2, west: -Math.PI / 2 }[room.facing] ?? 0) -
          0.08
      this.focus.copy(this.followCenter())
    } else if (
      this.first &&
      !player.place &&
      ['blockade-pass', 'quarry-yard'].includes(world.region)
    )
      this.offset = 0.57
    this.first = false
    if (!this.motion) this.hero.position.set(player.x, terrainHeight(player), player.z)
    this.openStones(
      world.changed.filter(
        (t) => old.tiles[t.i]?.kind === 'closed' && t.kind === 'open' && frame.tiles[t.i],
      ),
      player,
    )
    this.dirty = true
  }
  animate(now, dt) {
    Valley.prototype.animate.call(this, now, dt)
    if (this.portrait) return
    this.residents.tick(dt)
    this.combat.animate(now)
    lead(this, now)
    const at = index(Math.round(this.hero.position.x), Math.round(this.hero.position.z))
    const room = this.view.tiles[at]?.plot?.shop
    const next = room?.inside.has(at) ? room.door : null
    if (this.stream.land.world.interior !== next) {
      const prev = this.stream.land.world.interior
      this.stream.land = { ...this.view, world: { ...this.view.world, interior: next } }
      for (const d of [prev, next]) {
        const shop = this.view.tiles[d]?.plot?.shop
        if (shop)
          this.stream.invalidate(
            [...shop.shell, ...shop.inside].map((i) => this.view.tiles[i]).filter(Boolean),
          )
      }
    }
  }
  paintClues(now) {
    Valley.prototype.paintClues.call(
      this,
      now,
      this.changed.size ? this.visibleTiles : (this.clueTiles ?? this.visibleTiles),
    )
    this.combat.paint(now)
    this.residents.paint(now)
    if (!this.motion) return
    const path = this.motion.path
    const start = Math.floor(this.motion.distance ?? 0) + 1
    for (const i of path.slice(start)) {
      const t = this.view.tiles[i]
      if (!t || t.number) continue
      const p = this.screen(t.x, terrainHeight(t) + 0.11, t.z)
      if (!p.visible) continue
      this.ctx.beginPath()
      this.ctx.arc(p.x, p.y, 3, 0, Math.PI * 2)
      this.ctx.fillStyle = '#fff2a5'
      this.ctx.strokeStyle = '#835223'
      this.ctx.lineWidth = 1.5
      this.ctx.fill()
      this.ctx.stroke()
    }
  }
  shiftFocus(x, z) {
    super.shiftFocus(x, z)
    const [a, b] = cameraLimit(this.view.world.visible, this.focus.x, this.focus.z)
    this.focus.set(a, 0, b)
  }
  updateCamera(dt) {
    if (this.portrait) return super.updateCamera(dt)
    super.updateCamera(dt)
    if (!this.follow) return
    // A straight return from a distant map pin can cut across an unvisited region.
    // Snap to the traveler when the interpolation would cross the boundary.
    const { x, z } = this.focus
    const [a, b] = cameraLimit(this.view.world.visible, x, z)
    if (x === a && z === b) return
    this.focus.copy(this.followCenter())
    super.updateCamera(0)
  }
  focusOn(t) {
    const [x, z] = cameraLimit(this.view.world.visible, t.x, t.z)
    super.focusOn({ x, z })
  }
  // A long vertical step follows the outside face, then the traveler pulls over the lip.
  stride(a, b, v, now, turn) {
    if (Math.abs(a.i - b.i) !== width || !ladders.has(Math.min(a.i, b.i)))
      return super.stride(a, b, v, now, turn)
    const up = a.i > b.i,
      low = up ? a : b,
      high = up ? b : a
    const u = up ? v : 1 - v
    this.climbing = u > 0.07 && u < 0.88
    const h = clamp((u - 0.08) / 0.72, 0, 1)
    this.hero.rotation.y = Math.PI
    this.hero.position.set(
      low.x,
      (1 - h) * this.surface(low, now) + h * this.surface(high, now),
      low.z - 0.23 * clamp(u / 0.12, 0, 1) - 0.77 * clamp((u - 0.78) / 0.22, 0, 1),
    )
  }
  walk(path, finish) {
    if (path.length < 2 || this.reduced) {
      finish()
      return
    }
    const step = Math.min(5600 / (path.length - 1), path.length > 12 ? 88 : 155)
    const arrival = [0]
    for (let j = 1; j < path.length; j++) {
      const a = path[j - 1],
        b = path[j]
      arrival.push(
        arrival[j - 1] + (Math.abs(a - b) === width && ladders.has(Math.min(a, b)) ? 850 : step),
      )
    }
    this.motion = {
      path,
      arrival,
      distance: 0,
      arrive: finish,
      elapsed: 0,
      duration: arrival.at(-1),
    }
    this.follow = this.autoFollow ?? true
    this.dirty = true
  }
}
