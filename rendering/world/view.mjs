import { Seals } from './seals.mjs'
import { nextFrameTime } from '../frame-time.mjs'
import { Valley, terrainHeight } from '../valley.mjs'
import { clamp } from '../geometry.mjs'
import { Stream } from './stream.mjs'
import { width, height } from './terrain.mjs'
import * as T from 'three'

export class WorldView extends Valley {
  constructor(canvas, labels, land, notify) {
    super(canvas, labels, notify)
    this.view = land
    this.renderBudget = 2800000
    this.labelHits = []
    this.changed = new Map()
    this.seals = new Seals(this.scene)
    this.stream = new Stream(this.terrain, land)
    this.water.scale.setScalar(4)
    this.water.position.x = width / 2
    this.water.position.z = height / 2
    this.focus.copy(this.followCenter())
    this.hero.position.copy(this.focus)
    this.aim.copy(this.focus)
    this.yaw = -0.24
    this.pitch = 49
    this.offset = 0.16
    this.sun.target.position.y = -100
    this.renderer.shadowMap.needsUpdate = true
    this.visibleTiles = []
    this.route = []
    this.lookAtPlayer()
  }
  followCenter() {
    const t = this.view.tiles[this.view.player]
    const focus = this.motion ? this.hero.position.clone() : new T.Vector3(t.x, t.rise ?? 0, t.z)
    const idx = Math.round(focus.z) * width + Math.round(focus.x)
    const room = this.view.tiles[idx]?.plot?.shop
    if (room?.inside.has(idx)) {
      focus.x = (focus.x + room.x) / 2
      focus.z = (focus.z + room.z) / 2
    }
    return focus
  }
  lookAtPlayer() {
    this.panKeys.clear()
    this.follow = this.autoFollow ?? true
    this.focus.copy(this.followCenter())
    this.dirty = true
  }
  overview() {
    this.top = !this.top
    this.dirty = true
  }
  distance() {
    const aspect = this.w / this.h
    return clamp(
      (aspect < 0.9 ? 17 : 14.7) * (this.top ? 1.35 : 1) * Math.exp(this.offset),
      6.5,
      37,
    )
  }
  zoom(delta) {
    if (this.portrait) return super.zoom(delta)
    this.offset = clamp(this.offset + delta, -1, 0.93)
    this.dirty = true
  }
  focusOn(t) {
    this.panKeys.clear()
    this.follow = false
    this.focus.set(t.x, 0, t.z)
    this.dirty = true
  }
  queue(path, finish) {
    this.route = path.slice(1)
    this.done = finish
    this.advance()
  }
  // Resolve exactly one arrival at a time. An interrupted approach never opens the target.
  reveal(targets, feedback) {
    const land = this.view
    const next = () => {
      const remaining = targets.filter((i) => land.tiles[i]?.kind === 'closed')
      const leg = remaining
        .filter((i) => land.tiles[i].frontier)
        .map((i) => ({ i, path: land.path(i) }))
        .filter((t) => t.path)
        .sort((a, b) => a.path.length - b.path.length || a.i - b.i)[0]
      if (!leg) {
        for (const i of remaining) if (!land.tiles[i].mark) this.apply(i, 'mark-safe', feedback)
        return
      }
      this.queue(leg.path, () => {
        this.motion = { to: leg.i, elapsed: 0, reveal: true, feedback, next }
        this.dirty = true
      })
    }
    next()
  }
  apply(i, type, feedback, now = performance.now()) {
    const land = this.view,
      hp = land.health
    if (!land.act(i, type)) return false
    this.stream.invalidate(land.effects)
    this.openStones(land.opened, land.tiles[i], now)
    this.dirty = true
    feedback(land.tiles[i], type, hp - land.health)
    return true
  }
  advance() {
    if (!this.route.length) {
      const finish = this.done
      this.done = null
      finish?.()
      return
    }
    const target = this.route.shift()
    if (!this.view.safe(target) || !this.view.steps(this.view.player).includes(target)) {
      this.route = []
      this.done = null
      return
    }
    this.motion = { from: this.view.player, to: target, elapsed: 0 }
    this.dirty = true
  }
  animate(now, dt) {
    const hero = this.hero,
      land = this.view
    const a = land.tiles[land.player],
      m = this.motion
    let speed = 0
    if (m) {
      m.elapsed += dt
      const f = this.reduced ? 1 : Math.min(1, m.elapsed / (m.reveal ? 0.165 : 0.128))
      const b = land.tiles[m.to]
      // Resolve hazards only on arrival, after the player can no longer cancel the step.
      this.stride(a, b, f, now, 1 - Math.exp(-dt * 28))
      speed = this.reduced ? 0 : Math.sin(now * 0.024)
      if (f === 1) {
        this.motion = null
        if (m.reveal) this.apply(m.to, 'reveal', m.feedback, now)
        const found = b.icon
        if (land.arrive(m.to)) {
          if (found) this.stream.invalidate([b])
          this.onStep(a, b, found)
          if (m.reveal) m.next()
          else this.advance()
        }
        const tile = land.tiles[land.player]
        hero.position.set(tile.x, this.surface(tile, now), tile.z)
      }
    } else hero.position.set(a.x, this.surface(a, now), a.z)
    this.shadow.position.set(hero.position.x, hero.position.y + 0.017, hero.position.z)
    this.pose(now, speed, !!m, this.top ? 0.51 : 0.29, this.reduced)
  }
  pick(x, y) {
    const sign = this.signAt(x, y)
    if (sign) return sign.destination.anchor
    const hit = this.labelHits.findLast((h) =>
      h.round
        ? Math.hypot((x - h.x) / h.w, (y - h.y) / h.h) <= 1
        : Math.abs(x - h.x) < h.w && Math.abs(y - h.y) < h.h,
    )
    if (hit) return hit.index
    this.ray.setFromCamera({ x: (x / this.w) * 2 - 1, y: 1 - (y / this.h) * 2 }, this.camera)
    const meshes = []
    for (const key of this.stream.visible ?? []) {
      const slot = this.stream.cache.get(key)
      if (!this.ray.ray.intersectsBox(slot.bounds)) continue
      for (const mesh of slot.batches.values()) if (mesh.visible) meshes.push(mesh)
    }
    const part = this.movingHit(this.ray.intersectObjects(meshes, false)[0])
    const person = this.ray.intersectObject(this.hero, true)[0]
    const animal = this.residents?.pick(this.ray) ?? this.combat?.pick(this.ray)
    if (
      animal &&
      animal.distance < (part?.distance ?? Infinity) &&
      animal.distance < (person?.distance ?? Infinity)
    )
      return animal.cell
    if (person && (!part || person.distance < part.distance)) return this.view.player
    return part?.object.userData.owners[part.instanceId] ?? null
  }
  signAt(x, y) {
    return this.signHits?.find((s) => Math.abs(x - s.x) <= s.w / 2 && Math.abs(y - s.y) <= s.h / 2)
  }
  paintSigns() {
    const ctx = this.ctx,
      compact = this.w < 700 || this.h < 500
    const font = clamp(this.h * 0.017, compact ? 12 : 14, 24) * (this.textScale ?? 1),
      h = font + 16
    this.signHits = []
    ctx.font = '600 ' + font + 'px "Microsoft YaHei", sans-serif'
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'center'
    const actor = this.screen(
      this.hero.position.x,
      this.hero.position.y + 0.82,
      this.hero.position.z,
    )
    const occupied = this.labelHits.map((label) => ({
      x: label.x,
      y: label.y,
      w: label.w * 2,
      h: label.h * 2,
    }))
    occupied.push({
      x: actor.x,
      y: actor.y,
      w: (this.h / this.distance()) * 1.35,
      h: (this.h / this.distance()) * 2,
    })
    for (const { t, destination, dx, dz } of this.view.signs) {
      const p = this.screen(t.x, terrainHeight(t) + 0.08, t.z)
      if (!p.visible || p.x < 0 || p.x > this.w || p.y < 0 || p.y > this.h) continue
      const name = destination.name.split(' · ').at(-1).replace('营地北面的旧路', '北路')
      const w = ctx.measureText(name).width + font + 29
      const edge = this.w * 0.025 + (this.w >= 1900 ? 70 : 54)
      const x = clamp(p.x, w / 2 + 7, this.w - w / 2 - edge)
      const y = p.y - h - 13
      if (y < h / 2 + 6) continue
      if (x - w / 2 < (compact ? 245 : 300) && y < (compact ? 135 : 192)) continue
      if (
        x + w / 2 > this.w - (compact ? 146 : Math.max(219, this.w * 0.18)) &&
        y < (compact ? 145 : Math.max(226, this.w * 0.18))
      )
        continue
      if (
        occupied.some(
          (a) => Math.abs(a.x - x) < (w + a.w) / 2 + 3 && Math.abs(a.y - y) < (h + a.h) / 2 + 3,
        )
      )
        continue
      const next = this.screen(t.x + dx, terrainHeight(t) + 0.08, t.z + dz)
      const hit = { x, y, w, h, destination }
      this.signHits.push(hit)
      occupied.push(hit)
      ctx.save()
      ctx.beginPath()
      ctx.moveTo(x, y + h / 2)
      ctx.lineTo(p.x, p.y)
      ctx.strokeStyle = '#64432e'
      ctx.lineWidth = 3
      ctx.stroke()
      ctx.translate(x, y)
      ctx.beginPath()
      ctx.roundRect(-w / 2, -h / 2, w, h, 6)
      ctx.fillStyle = this.signHover === destination ? '#996136' : '#392819ee'
      ctx.fill()
      ctx.strokeStyle = '#ffdb92'
      ctx.lineWidth = 1.3
      ctx.stroke()
      ctx.fillStyle = '#fff1cb'
      ctx.fillText(name, font * 0.65, 0)
      ctx.translate(-w / 2 + font * 0.98, 0)
      ctx.rotate(Math.atan2(next.y - p.y, next.x - p.x))
      ctx.beginPath()
      ctx.moveTo(font * 0.46, 0)
      ctx.lineTo(-font * 0.34, -font * 0.38)
      ctx.lineTo(-font * 0.16, 0)
      ctx.lineTo(-font * 0.34, font * 0.38)
      ctx.closePath()
      ctx.fillStyle = '#ffca63'
      ctx.fill()
      ctx.restore()
    }
  }
  // A selection lives on the HUD. Its buffers don't scale with the length of a planned walk.
  paintClues(now) {
    super.paintClues(now, this.visibleTiles)
    const ctx = this.ctx,
      land = this.view
    const corners = (t) =>
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([a, b]) => this.screen(t.x + a * 0.44, terrainHeight(t) + 0.02, t.z + b * 0.44))
    const target = land.tiles[this.hover]
    if (target && !this.motion && !this.signHover) {
      ctx.beginPath()
      for (const p of corners(target)) ctx.lineTo(p.x, p.y)
      ctx.closePath()
      ctx.strokeStyle = this.preview ? '#ffdc76' : '#fd9368'
      ctx.lineWidth = 2.6
      ctx.stroke()
    }
    if (this.motion || (target && this.preview && !this.signHover)) {
      const r = this.motion ? [this.motion.to, ...this.route] : this.preview.slice(1)
      for (const id of r) {
        const t = land.tiles[id],
          p = this.screen(t.x, terrainHeight(t) + 0.13, t.z)
        if (!p.visible || p.x < 0 || p.y < 0 || p.x > this.w || p.y > this.h || t.number) continue
        ctx.beginPath()
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2)
        ctx.fillStyle = '#fff49d'
        ctx.strokeStyle = '#885026'
        ctx.lineWidth = 1.35
        ctx.fill()
        ctx.stroke()
      }
    }
    for (const t of this.visibleTiles) {
      if (
        !t.stop ||
        t.number ||
        t.icon ||
        t.i === land.player ||
        (this.motion && this.route.includes(t.i))
      )
        continue
      const p = this.screen(t.x, terrainHeight(t) + 0.06, t.z)
      if (!p.visible || p.x < 0 || p.y < 0 || p.x > this.w || p.y > this.h) continue
      const r = clamp((this.h / this.distance()) * 0.15, 5, 15)
      ctx.beginPath()
      ctx.moveTo(p.x, p.y - r)
      ctx.lineTo(p.x + r, p.y)
      ctx.lineTo(p.x, p.y + r)
      ctx.lineTo(p.x - r, p.y)
      ctx.closePath()
      ctx.fillStyle = '#925323'
      ctx.fill()
      ctx.strokeStyle = '#fff3ae'
      ctx.lineWidth = 2
      ctx.stroke()
    }
    this.signHits = []
    if (!this.motion && this.distance() < 32) this.paintSigns()
  }
  frame(now) {
    // While the traveler is on the stand, leave the world chunk pool untouched.
    if (this.portrait) return super.frame(now)
    this.frameHandle = requestAnimationFrame(this.frame)
    if (!this.view || document.hidden || (this.blocked && !this.mapPreview) || !this.w || !this.h)
      return
    if (this.mapPreview && !this.dirty && !this.stream.pending) return
    if (
      !this.dirty &&
      !this.panKeys.size &&
      !this.motion &&
      !this.combat?.moving &&
      !this.combat?.fx &&
      !this.residents?.shots.length &&
      !this.changed.size &&
      !this.stream.pending &&
      this.reduced
    )
      return
    const deadline = nextFrameTime(now, this.fps, this.nextDraw)
    if (deadline === null) return
    this.nextDraw = deadline
    const dt = Math.min(0.1, (now - this.last) / 1000)
    this.last = now
    if (this.playRiverScene(now)) return
    // A modal can point the camera elsewhere while the traveler waits at the same step.
    const waiting = this.motion && this.inputBlocked?.() && !this.combat?.current
    if (!this.blocked && !waiting) this.animate(now, dt)
    this.updateCamera(dt)
    this.lowerTiles(now)
    const pending = this.stream.pending
    if (this.stream.update(this.camera, this.focus)) {
      this.combat?.sync(this.view.world.animals)
      this.residents?.tick(0)
      this.visibleTiles = [...this.stream.visible].flatMap((k) => this.stream.cache.get(k).tiles)
      this.clueTiles = this.visibleTiles.filter(
        (t) => t.number || t.label || t.mark || t.kind === 'flag' || t.icon === 'exit',
      )
      this.seals.sync(this.visibleTiles, this.view, now, this.reduced)
      this.labelsInView = this.visibleTiles.filter((t) => t.title && t.station == null)
      this.renderer.shadowMap.needsUpdate = true
    }
    if (this.sun.target.position.distanceTo(this.focus) > 4) {
      this.sun.target.position.copy(this.focus)
      this.sun.position.copy(this.focus).add(new T.Vector3(-10, 19, 9))
      this.renderer.shadowMap.needsUpdate = true
    }
    this.seals.animate(now, this.reduced)
    this.water.material.uniforms.uTime.value = this.reduced ? 0 : now / 1000
    this.renderer.render(this.scene, this.camera)
    if (this.motion || this.dirty || pending || this.changed.size) {
      this.paintClues(now)
      this.onChange()
    }
    this.lastDraw = now
    this.dirty = !!(
      (!this.mapPreview && ((!waiting && this.motion) || this.changed.size)) ||
      (this.follow && this.focus.distanceTo(this.followCenter()) > 0.002)
    )
  }
  dispose() {
    this.seals.dispose()
    this.combat?.dispose()
    this.stream.dispose()
    super.dispose()
  }
}
