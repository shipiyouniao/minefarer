import { poseGuardian } from './guardian-motion.mjs'
import * as T from 'three'
import { guardian } from './guardians.mjs'
import { clamp } from './geometry.mjs'
export const turnDuration = 850
const sinPulse = (u) => Math.sin(Math.PI * u)
const light = {
  bastion: '#ffc753',
  brood: '#bf7eff',
  mirror: '#ffe583',
  echo: '#71faff',
  magnetic: '#ff7061',
  tide: '#4deded',
  clock: '#bf9eff',
  matrix: '#46ffc1',
  keelcrab: '#ffc477',
}
const shard = new T.OctahedronGeometry(0.5),
  circle = new T.TorusGeometry(0.5, 0.014, 6, 54)
const arc = new T.CylinderGeometry(0.5, 0.5, 1, 9)
const up = new T.Vector3(0, 1, 0)
const temp = new T.Object3D()
const ink = new T.Color()
function instances(shape, count, opacity = 1) {
  const g = new T.InstancedMesh(
    shape,
    new T.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity }),
    count,
  )
  g.count = 0
  g.frustumCulled = false
  return g
}
function put(g, col, p, w, h, d, q) {
  if (g.count >= g.instanceMatrix.count) return
  temp.position.copy(p)
  temp.scale.set(w, h, d)
  if (q) temp.quaternion.copy(q)
  else temp.rotation.set(Math.PI / 2, 0, 0)
  temp.updateMatrix()
  g.setMatrixAt(g.count, temp.matrix)
  g.setColorAt(g.count++, ink.set(col))
}
function beam(g, a, b, col, r) {
  const v = b.clone().sub(a)
  const d = v.length()
  if (d < 0.001) return
  const q = new T.Quaternion().setFromUnitVectors(up, v.normalize())
  put(g, col, a.clone().lerp(b, 0.5), r, d, r, q)
}
function particles(g, pos, col, u, n, scale = 1) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4,
      r = u * (0.3 + (i % 7) / 10) * scale,
      v = (1 - u) * 0.139 * scale
    const q = pos
      .clone()
      .add(
        new T.Vector3(
          Math.sin(a) * r,
          scale * u * (1.7 + (i % 5) * 0.24 - 2.67 * u),
          Math.cos(a) * r,
        ),
      )
    put(g, i % 3 ? col : '#fff4c8', q, v, v * 0.74, v * 2)
  }
}
/** Animate only published transitions. Nothing here dispatches a turn or stores encounter state. */
export class Arena {
  constructor(s, terrainHeight) {
    this.s = s
    this.height = terrainHeight
    this.actors = []
    this.bits = instances(shard, 164)
    this.loops = instances(circle, 56, 0.83)
    this.shafts = instances(arc, 94, 0.84)
    this.effects = [this.bits, this.loops, this.shafts]
    s.scene.add(...this.effects)
  }
  tile(i, y = 0) {
    const t = this.s.view.tiles[i]
    return new T.Vector3(t.x, this.height(t) + y, t.z)
  }
  draw(f, previous) {
    const b = f.battle,
      old = previous?.battle
    const key = b ? [b.kind, b.phase, b.actors.length].join('/') : ''
    if (key !== this.key) {
      for (const m of this.actors) m.root.removeFromParent()
      this.actors = b ? b.actors.map(() => guardian(b.kind, b.phase)) : []
      for (const m of this.actors) this.s.scene.add(m.root)
      this.key = key
    }
    this.b = b
    this.s.hero.visible = !f.convoy && !b?.shot
    this.s.shadow.visible = !f.convoy && !f.onboard && !b?.shot
    for (const m of this.effects) m.count = 0
    if (!b) {
      this.fx = null
      return
    }
    this.col = b.phase === 'dusk' ? '#68baff' : light[b.kind]
    const same = old?.kind === b.kind && f.id === previous.id
    if (!same || old.shot !== b.shot) this.shotStart = performance.now()
    if (!same || this.s.reduced || b.shot) this.fx = null
    else if (
      old.turn !== b.turn ||
      old.health !== b.health ||
      old.event !== b.event ||
      old.points !== b.points ||
      old.phase !== b.phase ||
      old.life !== b.life
    ) {
      const targets = previous.tiles.filter((t) => t.danger).map((t) => t.i)
      const devices = f.tiles
        .filter(
          (t) =>
            t.icon !== previous.tiles[t.i]?.icon ||
            t.lit !== previous.tiles[t.i]?.lit ||
            (t.label === '⚓' && previous.tiles[t.i]?.label !== '⚓'),
        )
        .map((t) => t.i)
      const turn = old.turn !== b.turn
      this.fx = {
        time: performance.now(),
        turn,
        targets,
        devices,
        previous: old,
        origin: previous.player,
        attack: b.health < old.health && old.phase === b.phase,
        hurt: b.life < old.life,
      }
    }
    this.actors.forEach(({ root }, i) => {
      root.userData.index = b.actors[i]
      root.position.copy(this.tile(b.actors[i]))
    })
  }
  pick(ray) {
    const hit = ray.intersectObjects(
      this.actors.map((m) => m.root),
      true,
    )[0]
    if (!hit) return
    let o = hit.object
    while (o && o.userData.index == null) o = o.parent
    return o ? { index: o.userData.index, distance: hit.distance } : null
  }
  cinematic(now) {
    const b = this.b,
      s = this.s
    if (!b?.shot) return false
    const u = clamp((now - this.shotStart) / 2200, 0, 1)
    const angle = -0.84 + 1.51 * u
    const p = this.tile(b.actors[0], b.kind === 'keelcrab' ? 0.93 : 0.82)
    const scale = b.kind === 'keelcrab' ? 1.7 : 1
    const r = Math.max(4.91, 3.54 / s.camera.aspect) * scale * (1.32 - 0.43 * Math.sin(u * 2.1))
    s.camera.position.set(r * Math.sin(angle), r * (0.625 - 0.216 * u), r * Math.cos(angle)).add(p)
    s.camera.lookAt(p)
    s.camera.updateMatrixWorld()
    return true
  }
  animate(now) {
    const s = this.s,
      b = this.b
    if (!b) return
    const time = s.reduced ? 0 : now * 0.001
    const q = b.shot ? clamp((now - this.shotStart) / 2000, 0, 1) : 0
    const fx = this.fx
    if (fx?.turn && b.kind === 'keelcrab' && s.fleet?.trip) fx.time = now
    const u = fx ? clamp((now - fx.time) / turnDuration, 0, 1) : 1
    const kick = Math.sin(Math.PI * u)
    if (u === 1) {
      if (fx?.turn && b.kind === 'magnetic' && b.drag?.length > 1 && !s.motion) {
        const p = this.tile(s.view.player)
        s.hero.position.copy(p)
      }
      this.fx = null
    }
    const { loops, bits, shafts, col } = this
    for (const g of this.effects) g.count = 0
    const player = this.tile(s.view.player, 0.39)
    const source = this.tile(b.actors[0], 0.69)
    this.actors.forEach((model, i) => {
      const { root } = model
      const p = this.tile(b.actors[i])
      root.position.copy(p)
      const high = b.kind === 'keelcrab' ? 1.85 : b.shot ? 1.16 : s.top ? 0.75 : 0.94
      const dead = b.shot === 'victory'
      const size = dead
        ? 1 - 0.993 * clamp((q - 0.53) / 0.47, 0, 1) ** 2
        : b.health === 0
          ? 0.47
          : 1
      root.scale.setScalar(high * size)
      root.rotation.y = b.shot ? -0.15 + q * 0.61 : s.yaw
      poseGuardian(model, b, i, fx, u, q, time, s.top, s.reduced)
      const halo = p.clone()
      halo.y += 0.075
      put(loops, b.exposed ? '#71ffd4' : col, halo, high * 1.24, high * 1.24, 1)
      if (b.shot) {
        const a = dead ? q : clamp((q - 0.24) / 0.76, 0, 1)
        for (let j = 0; j < 3; j++) {
          const v = (a + j / 3) % 1
          const r = 0.25 + v * 3
          const h = halo.clone()
          h.y += 0.16 * j
          put(loops, col, h, r, r, 1)
        }
        particles(bits, source, col, a, 31, 1.55)
        // Unique arrival silhouettes also preview how this adversary changes the board.
        if (!dead) {
          const rise = Math.sin(Math.PI * q),
            bright = halo.clone()
          bright.y += 0.73
          if (b.kind === 'bastion') {
            for (let j = 0; j < 6; j++) {
              const ang = (j * Math.PI) / 3 + q
              const base = halo
                .clone()
                .add(new T.Vector3(1.09 * Math.sin(ang), 0, 1.09 * Math.cos(ang)))
              beam(
                shafts,
                base,
                base.clone().add(new T.Vector3(0, rise * (0.56 + (j % 2) * 0.61), 0)),
                col,
                0.095,
              )
            }
          } else if (b.kind === 'brood') {
            for (let j = 0; j < 8; j++) {
              const edge = halo
                .clone()
                .add(new T.Vector3(2.3 * Math.sin(j * 0.7854), 0.04, 2.3 * Math.cos(j * 0.7854)))
              beam(shafts, halo, edge, '#ffdecf', 0.027 * rise)
            }
          } else if (b.kind === 'mirror') {
            for (const k of [-1, 1]) {
              const other = bright.clone()
              other.x += rise * k * 1.19
              put(bits, k === 1 ? '#fed165' : '#74beff', other, 0.44, 0.33, 1.32)
              beam(shafts, other, bright, k === 1 ? '#ffc341' : '#79caff', 0.05 * rise)
            }
          } else if (b.kind === 'magnetic') {
            for (const k of [-1, 1])
              for (let j = 0; j < 8; j++) {
                const p = bright.clone()
                p.x += k * (0.64 + rise * Math.cos(j * 0.078) * 0.59)
                p.z += Math.cos(q * 5 + j) * 0.54
                p.y += Math.sin(q * 5 + j) * 0.63
                beam(shafts, p, bright, k === 1 ? '#30d7ff' : '#ff7552', 0.019 * rise)
              }
          } else if (b.kind === 'matrix') {
            for (let j = 0; j < 9; j++) {
              const p = bright.clone()
              p.x += ((j % 3) - 1) * rise
              p.y += (Math.floor(j / 3) - 1) * rise
              p.z -= 0.41
              put(bits, '#24ffd4', p, 0.18, 0.18, 0.31)
            }
          } else if (b.kind === 'clock') {
            for (let j = 0; j < 12; j++) {
              const p = bright.clone(),
                a = (j * Math.PI) / 6 - q * 2
              p.x += 1.16 * Math.sin(a)
              p.y += 1.16 * Math.cos(a)
              p.z -= 0.32
              put(bits, '#ffdc7b', p, 0.09, 0.11, 0.23)
            }
          } else if (b.kind === 'echo') {
            for (let j = 0; j < 4; j++) {
              const r = (0.38 + j * 0.48) * rise
              put(loops, col, bright, r, r, 1, new T.Quaternion())
            }
          } else if (b.kind === 'keelcrab' || b.kind === 'tide') {
            for (let j = 0; j < 25; j++) {
              const p = halo.clone()
              p.x += Math.sin(j * 0.251) * 1.42
              p.z += Math.cos(j * 0.251) * 1.42
              p.y += rise * (1 + Math.sin(j + 7 * q)) * 0.56
              put(bits, '#6ff6ff', p, 0.092, 0.089, 0.5)
            }
          }
        }
      }
      if (b.kind === 'echo' && fx?.turn) {
        const wave = 1 + u * 3
        put(loops, col, halo, wave, wave, 1)
      }
    })
    if (b.path?.length > 1) {
      for (let i = 1; i < b.path.length; i++)
        beam(shafts, this.tile(b.path[i - 1], 0.092), this.tile(b.path[i], 0.092), '#fde076', 0.051)
    }
    if (b.afterimage != null) {
      const p = this.tile(b.afterimage, 0.41)
      put(bits, '#ca94ff', p, 0.33, 0.42, 0.7)
      put(loops, col, this.tile(b.afterimage, 0.05), 0.79, 0.79, 1)
    }
    if (b.kind === 'brood')
      for (const [a, z] of b.orders ?? []) {
        const p = this.tile(a, 0.156)
        beam(shafts, p, p.clone().lerp(this.tile(z, 0.16), 0.53), '#e6759a', 0.034)
      }
    if (b.braced) put(loops, '#8cffff', this.tile(s.view.player, 0.11), 1.17, 1.17, 1)
    if (fx && u < 1) {
      if (fx.attack && !(b.kind === 'keelcrab' && s.fleet?.trip)) {
        const target = this.tile(b.actors[0], 0.87)
        const start =
          b.kind === 'keelcrab' && b.counter != null ? this.tile(b.counter, 0.38) : player
        // Echo attacks affect every decoy visually, never reporting the private core ID.
        for (const i of b.actors) {
          const p = this.tile(i, 0.72)
          if (u < 0.56)
            beam(shafts, start, p.clone().lerp(start, Math.max(0, 1 - u * 3)), '#fff6ab', 0.082)
          if (u > 0.25) particles(bits, p, col, (u - 0.25) / 0.75, 23)
        }
        if (b.kind === 'keelcrab') put(loops, col, target, 1 + u * 4, 1 + u * 4, 1)
      }
      if (fx.turn && fx.previous.special && !s.fleet?.trip) {
        const lead = clamp(u / 0.42, 0, 1),
          release = clamp((u - 0.42) / 0.58, 0, 1)
        const bright = sinPulse(u)
        const core = source.clone()
        core.y += 0.3 + 0.54 * lead
        if (u < 0.46) {
          for (let j = 0; j < 8; j++) {
            const a = (j * Math.PI) / 4 + lead * 1.74
            const p = core.clone()
            p.x += Math.sin(a) * (1 - lead) * 1.9
            p.z += Math.cos(a) * (1 - lead) * 1.9
            p.y += Math.sin(a * 3) * 0.6 * (1 - lead)
            beam(shafts, p, core, col, bright * 0.048)
          }
        } else {
          particles(bits, core, col, release, 25, 1.36)
          for (const i of fx.targets.slice(0, 28)) {
            const p = this.tile(i, 0.12)
            const impact = sinPulse(release)
            const surge = p.clone()
            if (b.kind === 'matrix' || b.kind === 'clock' || b.kind === 'mirror') {
              surge.y += 2.7 * (1 - release)
              beam(shafts, p, surge, col, impact * 0.11)
            } else if (b.kind === 'bastion' || b.kind === 'keelcrab') {
              surge.y += impact * 0.82
              put(bits, col, surge, 0.38 * impact, 1.6 * impact, 0.33 * impact)
            } else {
              const start = core.clone().lerp(p, Math.max(0, release * 2 - 0.43))
              const dest = core.clone().lerp(p, Math.min(1, release * 2))
              if (release < 0.71) beam(shafts, start, dest, col, impact * 0.14)
            }
            put(loops, col, p, impact * 1.25, impact * 1.25, 1)
          }
        }
      }
      if (fx.turn && !(b.kind === 'keelcrab' && s.fleet?.trip)) {
        if (b.kind === 'bastion' || b.kind === 'brood' || b.kind === 'mirror') {
          for (const i of fx.targets) {
            const dest = this.tile(i, 0.147)
            const start = b.kind === 'mirror' ? this.tile(i, 1.4) : source
            beam(shafts, start, dest, b.kind === 'brood' ? '#de9bee' : col, kick * 0.026)
          }
        }
        if (b.kind === 'keelcrab') {
          for (const i of fx.targets) {
            const p = this.tile(i, 0.38)
            beam(
              shafts,
              p,
              p.clone().add(new T.Vector3(0.37, kick * 0.61, 0.25)),
              '#ffbe93',
              kick * 0.094,
            )
          }
        }
        for (const i of fx.targets) {
          const dest = this.tile(i, 0.135)
          const high = dest.clone()
          high.y += kick * (b.kind === 'clock' ? 1.55 : 0.53)
          beam(shafts, high, dest, b.kind === 'tide' ? '#55eaff' : '#ff7957', kick * 0.125)
          put(loops, col, dest, kick * 0.87, kick * 0.87, 1)
        }
        if (b.kind === 'magnetic') {
          const path = b.charge ?? []
          if (path.length > 1) {
            const p = u * (path.length - 1),
              j = Math.floor(p)
            this.actors[0].root.position
              .copy(this.tile(path[j]))
              .lerp(this.tile(path[j + 1]), p - j)
          }
          const drag = b.drag ?? []
          if (drag.length > 1 && !s.motion) {
            const p = u * (drag.length - 1),
              j = Math.floor(p)
            s.hero.position.copy(this.tile(drag[j])).lerp(this.tile(drag[j + 1]), p - j)
            s.shadow.position.copy(s.hero.position)
            s.shadow.position.y += 0.017
          }
          for (const i of b.burst ?? []) particles(bits, this.tile(i, 0.2), col, u, 7)
        }
        if (b.kind === 'clock' && fx.previous.afterimage != null) {
          beam(shafts, this.tile(fx.previous.afterimage, 0.5), source, col, 0.043 * kick)
        }
        if (b.kind === 'brood')
          for (const [a, z] of fx.previous.orders ?? []) {
            put(bits, col, this.tile(a, 0.24).lerp(this.tile(z, 0.26), u), 0.23, 0.23, 0.37)
          }
        if (b.kind === 'tide') put(loops, col, source, 14 * u, 14 * u, 1)
      }
      if (fx.hurt && !s.fleet?.trip)
        particles(bits, b.hit != null ? this.tile(b.hit, 0.46) : player, '#fe6643', u, 17)
      if (fx.previous.phase !== b.phase) {
        const r = 0.45 + u * 4
        put(loops, col, player, r, r, 1)
        particles(bits, source, col, u, 24)
      }
      for (const id of fx.devices.slice(0, 8)) {
        const p = this.tile(id, 0.39)
        particles(bits, p, col, u, 9)
        if (b.kind === 'matrix' || b.kind === 'bastion') beam(shafts, p, source, col, 0.074 * kick)
      }
    }
    for (const g of this.effects) {
      g.instanceMatrix.needsUpdate = true
      if (g.instanceColor) g.instanceColor.needsUpdate = true
    }
    if (this.fx || b.shot) s.dirty = true
  }
  clues() {
    const s = this.s,
      { ctx } = s,
      b = this.b
    if (!b) return
    if (b.afterimage != null && b.echoDamage) {
      const p = s.screen(...this.tile(b.afterimage, 0.55).toArray())
      ctx.fillStyle = '#5f2d95'
      ctx.font = 'bold 14px system-ui'
      ctx.fillText('−' + b.echoDamage, p.x, p.y - 9)
    }
    if (!b.grid) return
    ctx.save()
    ctx.font = 'bold 13px system-ui'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (const [offset, clues] of [b.grid.rows, b.grid.columns].entries()) {
      clues.forEach((runs, j) => {
        const i = b.grid.indices[offset === 0 ? j * 3 : j]
        const t = s.view.tiles[i]
        const p = s.screen(
          t.x - (offset === 0 ? 0.68 : 0),
          this.height(t) + 0.164,
          t.z - (offset === 1 ? 0.68 : 0),
        )
        const a = runs.length ? runs.join(' ') : '0'
        const w = a.length * 7 + 9
        ctx.beginPath()
        ctx.roundRect(p.x - w / 2, p.y - 9, w, 18, 5)
        ctx.fillStyle = '#1b3550'
        ctx.fill()
        ctx.fillStyle = '#fbe39c'
        ctx.fillText(a, p.x, p.y)
      })
    }
    ctx.restore()
  }
  dispose() {
    for (const g of this.effects) g.dispose()
  }
}
