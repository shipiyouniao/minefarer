import * as T from 'three'
import { chunk } from './terrain.mjs'
import { guardian } from '../guardians.mjs'
import { poseGuardian } from '../guardian-motion.mjs'
import { terrainHeight } from '../valley.mjs'
import { directionAngle } from '../geometry.mjs'

const round = new T.SphereGeometry(0.5, 18, 12),
  tip = new T.ConeGeometry(0.5, 1, 9)
const hoop = new T.TorusGeometry(0.5, 0.035, 8, 32)
const paints = new Map()
function paint(color) {
  if (!paints.has(color)) paints.set(color, new T.MeshStandardMaterial({ color, roughness: 0.55 }))
  return paints.get(color)
}

/** Tiny woodland and wetland dioramas. Local +Z points toward the traveler. */
export function miniature(d) {
  const root = new T.Group(),
    body = new T.Group(),
    wings = []
  root.add(body)
  const kind = d.beast,
    dark = '#241f38',
    warm = '#ffdf9d',
    ivory = '#fff2ce'
  function part(color, x, y, z, w, h, b, g = round) {
    const m = new T.Mesh(g, paint(color))
    m.position.set(x, y, z)
    m.scale.set(w, h, b)
    m.castShadow = d.id === -1
    m.userData.animal = d.id
    body.add(m)
    return m
  }
  const eyes = (x, y, z, r) => {
    for (const k of [-1, 1]) {
      part(dark, k * x, y, z, r, r * 1.38, r * 0.72)
      part('#ffffff', k * x - 0.013, y + 0.018, z + r * 0.32, r * 0.34, r * 0.39, r * 0.24)
    }
  }
  if (kind === 'hare') {
    part('#915068', 0, 0.3, -0.06, 0.57, 0.54, 0.64)
    part('#ed9972', 0, 0.52, 0.14, 0.596, 0.533, 0.51)
    part(ivory, 0, 0.42, 0.26, 0.42, 0.32, 0.34)
    for (const k of [-1, 1]) {
      part('#c86d54', k * 0.122, 0.896, 0.09, 0.159, 0.62, 0.147).rotation.z = -0.23 * k
      part('#ffccb7', k * 0.13, 0.9, 0.13, 0.093, 0.48, 0.112).rotation.z = -0.23 * k
      part('#fed79e', k * 0.191, 0.105, 0.122, 0.197, 0.199, 0.39)
    }
    part(ivory, 0, 0.316, -0.347, 0.29, 0.29, 0.29)
    eyes(0.135, 0.523, 0.353, 0.081)
    part('#613441', 0, 0.45, 0.427, 0.074, 0.043, 0.055)
  } else if (kind === 'owl') {
    part('#55365f', 0, 0.5, 0, 0.666, 0.73, 0.58)
    part('#c99767', 0, 0.41, 0.115, 0.51, 0.52, 0.465)
    part('#574066', 0, 0.785, 0.007, 0.771, 0.488, 0.551)
    for (const k of [-1, 1]) {
      part('#553860', 0.259 * k, 1, 0, 0.209, 0.309, 0.21, tip).rotation.z = -k * 0.418
      part(warm, k * 0.153, 0.778, 0.199, 0.35, 0.365, 0.177)
      part('#d87732', k * 0.153, 0.768, 0.246, 0.255, 0.255, 0.145)
      wings.push(part('#403458', 0.306 * k, 0.549, -0.06, 0.185, 0.543, 0.463))
      part('#e5952d', k * 0.112, 0.145, 0.15, 0.13, 0.135, 0.21)
    }
    eyes(0.15, 0.76, 0.318, 0.106)
    part('#fab038', 0, 0.656, 0.338, 0.159, 0.204, 0.129, tip).rotation.x = 2.77
  } else if (kind === 'crab') {
    part('#973636', 0, 0.22, 0, 0.714, 0.338, 0.58)
    part('#e78232', 0, 0.309, -0.01, 0.68, 0.31, 0.515)
    for (const k of [-1, 1]) {
      for (let j = -1; j <= 1; j++)
        part('#992b33', k * 0.327, 0.119, 0.176 * j, 0.25, 0.106, 0.085).rotation.z = k * -0.64
      part(warm, k * 0.147, 0.4, 0.156, 0.146, 0.206, 0.146)
      const p = new T.Group()
      p.position.set(k * 0.37, 0.361, 0.237)
      body.add(p)
      wings.push(p)
      for (const [dy, dx, w, h] of [
        [0, 0, 0.215, 0.268],
        [0.136, -0.071, 0.083, 0.211],
        [0.132, 0.07, 0.099, 0.183],
      ]) {
        const f = part('#db4632', dx, dy, 0, w, h, 0.18)
        p.add(f)
      }
    }
    eyes(0.147, 0.428, 0.222, 0.073)
    part(warm, 0, 0.45, -0.036, 0.22, 0.064, 0.26)
  } else if (kind === 'heron') {
    part('#85becb', 0, 0.508, -0.058, 0.42, 0.43, 0.691)
    part('#fffae1', 0, 0.74, 0.173, 0.215, 0.563, 0.223).rotation.x = 0.27
    part('#fff4cb', 0, 1.035, 0.233, 0.34, 0.302, 0.33)
    part('#283356', 0, 1.162, 0.114, 0.339, 0.14, 0.465).rotation.x = 0.25
    part('#ffad33', 0, 1.017, 0.559, 0.127, 0.489, 0.157, tip).rotation.x = Math.PI / 2
    for (const k of [-1, 1]) {
      part('#d47431', k * 0.091, 0.187, 0.045, 0.04, 0.39, 0.039)
      part('#f5b14b', k * 0.091, 0.037, 0.101, 0.109, 0.053, 0.189)
      wings.push(part('#306286', k * 0.204, 0.499, -0.118, 0.134, 0.289, 0.575))
    }
    eyes(0.126, 1.062, 0.328, 0.059)
  } else if (kind === 'fox') {
    const fur = '#d85727'
    part(fur, 0, 0.33, -0.03, 0.56, 0.53, 0.78)
    part(ivory, 0, 0.39, 0.21, 0.48, 0.45, 0.34)
    part(fur, 0, 0.64, 0.2, 0.78, 0.63, 0.61)
    for (const k of [-1, 1]) {
      part(fur, k * 0.235, 0.94, 0.18, 0.32, 0.47, 0.31, tip).rotation.z = -0.23 * k
      part('#612239', k * 0.24, 0.945, 0.246, 0.2, 0.34, 0.26, tip).rotation.z = -0.23 * k
      part(ivory, k * 0.183, 0.542, 0.39, 0.32, 0.2, 0.16).rotation.z = 0.28 * k
      for (const z of [-0.2, 0.19]) part('#533043', k * 0.154, 0.131, z, 0.145, 0.26, 0.156)
    }
    part(dark, 0, 0.568, 0.5, 0.097, 0.073, 0.071)
    eyes(0.145, 0.664, 0.471, 0.072)
    part(fur, 0.25, 0.42, -0.37, 0.45, 0.77, 0.42).rotation.z = -0.58
    part(ivory, 0.412, 0.704, -0.37, 0.35, 0.39, 0.34, tip).rotation.z = -0.48
  } else if (kind === 'stag') {
    part(dark, 0, 0.29, 0, 0.8, 0.45, 0.92)
    for (const k of [-1, 1]) {
      part('#177e6f', k * 0.184, 0.48, -0.07, 0.45, 0.58, 0.77).rotation.z = -k * 0.24
      part('#efb752', k * 0.2, 0.676, -0.02, 0.38, 0.21, 0.23).rotation.z = -k * 0.24
      for (let z = -0.27; z < 0.35; z += 0.27)
        part('#5c3a32', k * 0.362, 0.16, z, 0.19, 0.31, 0.17).rotation.z = k * 0.65
      part(warm, k * 0.125, 0.64, 0.36, 0.139, 0.45, 0.126, tip).rotation.z = -k * 0.32
    }
    part('#164553', 0, 0.39, 0.332, 0.635, 0.5, 0.409)
    eyes(0.157, 0.41, 0.514, 0.085)
    part('#e5a549', 0, 0.83, 0.32, 0.2, 0.66, 0.22, tip).rotation.x = 0.21
    part('#ffdc8d', 0, 1.156, 0.39, 0.088, 0.11, 0.095)
  } else if (kind === 'ray') {
    part('#177caa', 0, 0.38, 0, 0.72, 0.43, 0.93)
    part('#dfecdb', 0, 0.285, 0.03, 0.645, 0.31, 0.9)
    for (const k of [-1, 1]) {
      const fin = part('#15bbc7', k * 0.369, 0.423, -0.034, 0.72, 0.145, 0.59)
      wings.push(fin)
      part('#ffc960', k * 0.194, 0.566, 0.006, 0.08, 0.058, 0.25)
      part('#f79e33', k * 0.219, 0.433, 0.27, 0.16, 0.19, 0.15)
    }
    eyes(0.212, 0.434, 0.33, 0.074)
    part('#133e66', 0, 0.412, -0.558, 0.082, 0.082, 0.52).rotation.x = 0.4
    part('#ffc960', 0, 0.517, -0.814, 0.127, 0.12, 0.17)
  } else {
    for (const k of [-1, 1]) {
      const wing = new T.Group()
      body.add(wing)
      for (const [c, x, y, z, w, h, a] of [
        ['#472368', 0.326, 0.766, 0, 0.481, 0.704, -0.68],
        ['#b695f2', 0.34, 0.783, 0.03, 0.385, 0.58, -0.68],
        ['#482871', 0.395, 0.842, 0.068, 0.214, 0.25, -0.68],
        ['#ffe998', 0.405, 0.854, 0.09, 0.13, 0.13, 0],
        ['#8e64bd', 0.28, 0.45, 0, 0.401, 0.352, 0.24],
        ['#ffc681', 0.327, 0.4, 0.06, 0.14, 0.12, 0],
      ]) {
        const m = part(c, k * x, y, z, w, h, 0.117)
        m.rotation.z = a * k
        wing.add(m)
      }
      wings.push(wing)
      part(warm, k * 0.117, 0.857, 0.156, 0.04, 0.31, 0.038).rotation.z = -k * 0.48
      part('#ffa537', k * 0.185, 0.992, 0.169, 0.084, 0.09, 0.08)
    }
    part('#76396f', 0, 0.493, 0.11, 0.235, 0.59, 0.246)
    part('#ffd263', 0, 0.307, 0.131, 0.204, 0.255, 0.244)
    part('#fff0d7', 0, 0.67, 0.149, 0.39, 0.363, 0.333)
    eyes(0.084, 0.668, 0.3, 0.071)
  }
  const pulse = new T.Mesh(
    hoop,
    new T.MeshBasicMaterial({ color: 0xffbb53, transparent: true, depthWrite: false }),
  )
  pulse.rotation.x = -Math.PI / 2
  pulse.position.y = 0.033
  pulse.visible = false
  root.add(pulse)
  return { root, body, wings, pulse, kind }
}

export class Wildlife {
  constructor(scene) {
    this.scene = scene
    this.models = new Map()
    this.reserve = new Map()
    this.current = null
    this.moving = false
  }
  // Keep a few detached models per species for nearby camera reversals. A recycled
  // animal must not keep the last occupant's picking ID, gait or strike animation.
  borrow(d) {
    const m = this.reserve.get(d.beast)?.pop()
    if (!m) return miniature(d)
    m.body.traverse((part) => {
      if (part.isMesh) part.userData.animal = d.id
    })
    m.body.position.y = 0
    m.body.scale.setScalar(1)
    m.body.rotation.set(0, 0, 0)
    m.root.rotation.y = 0
    for (const wing of m.wings) wing.rotation.set(0, 0, 0)
    m.pulse.scale.setScalar(1)
    m.pulse.visible = false
    return m
  }
  // The shared geometry and surface materials live beyond a chunk eviction.
  recycle(m) {
    m.root.visible = false
    m.root.removeFromParent()
    m.travel = null
    const pool = this.reserve.get(m.kind) ?? []
    if (pool.length < 3) {
      pool.push(m)
      this.reserve.set(m.kind, pool)
    } else m.pulse.material.dispose()
  }
  dispose() {
    for (const pool of this.reserve.values()) for (const m of pool) m.pulse.material.dispose()
    this.reserve.clear()
  }
  sync(animals) {
    const now = performance.now()
    // Keep wildlife simulation independent of view distance. Only resident chunks own actors.
    const active = this.current?.animal.id
    const visible = this.scene.stream.visible
    animals = animals.filter((d) => {
      const t = this.scene.view.tiles[d.position]
      return (
        d.id === active ||
        (t &&
          (visible?.has(chunk(t.x, t.z)) ||
            this.scene.view.world.hunt?.opponents.some((f) => f.square === d.position)))
      )
    })
    const ids = new Set(animals.map((d) => d.id))
    for (const [id, m] of this.models)
      if (!ids.has(id)) {
        this.models.delete(id)
        this.recycle(m)
      }
    for (const d of animals) {
      if (!this.models.has(d.id)) {
        const model = this.borrow(d)
        model.root.visible = false
        this.models.set(d.id, model)
        this.scene.scene.add(model.root)
      }
      const m = this.models.get(d.id)
      const t = this.scene.view.tiles[d.position]
      if (!t) {
        m.root.visible = false
        continue
      }
      const end = new T.Vector3(t.x, terrainHeight(t), t.z)
      if (
        d.id === active ||
        !m.root.visible ||
        m.root.position.distanceTo(end) > 1.55 ||
        this.scene.reduced
      ) {
        m.travel = null
        m.root.position.copy(end)
      } else if (m.cell !== d.position) {
        const facing = Math.atan2(t.x - m.root.position.x, t.z - m.root.position.z)
        m.travel = {
          from: m.root.position.clone(),
          to: end,
          start: now,
          yaw: m.root.rotation.y,
          turn: directionAngle(facing, m.root.rotation.y),
          duration: d.activity === 'escape' ? 320 : d.activity === 'stalk' ? 465 : 810,
        }
      }
      m.hp = d.hp
      m.cell = d.position
      m.activity = d.activity
      m.root.visible = true
      if (
        d.id !== active &&
        !this.scene.view.world.hunt?.opponents.some((f) => f.square === d.position)
      )
        m.pulse.visible = false
    }
    this.scene.dirty = true
  }
  /** Reuse the model and turntable in the journal without moving the live animal. */
  preview(beast) {
    const s = this.scene
    if (this.specimen) {
      s.scene.remove(this.specimen.root)
      this.specimen.pulse?.material.dispose()
      this.specimen = null
    }
    s.hero.visible = !beast
    if (!beast) return
    const field = ['stag', 'fox', 'ray', 'moth', 'crab', 'heron', 'hare', 'owl'].includes(beast)
    const m = (this.specimen = field
      ? miniature({ beast, id: -1 })
      : beast === 'hatchling'
        ? loomling()
        : guardian(beast, 'dawn'))
    m.kind = beast
    m.root.position.copy(s.hero.position)
    m.root.scale.setScalar(field ? 1.21 : beast === 'hatchling' ? 1.66 : 0.8)
    m.root.rotation.y = s.portrait.yaw + 0.46
    s.dirty = true
    s.scene.add(m.root)
  }
  poseSpecimen(now) {
    const m = this.specimen
    if (!m) return
    const t = this.scene.reduced ? 0 : now / 1000
    if (m.figure) poseGuardian(m, { kind: m.kind }, 0, null, 0, 0, t, false, this.scene.reduced)
    else if (m.body) {
      m.body.position.y = 0.04 * Math.sin(t * 2.1)
      m.wings.forEach((w, i) => (w.rotation.y = (i ? 1 : -1) * (0.45 + 0.22 * Math.sin(t * 4))))
    }
  }
  pick(ray) {
    const bodies = []
    for (const m of this.models.values()) if (m.root.visible) bodies.push(m.body)
    const hit = ray.intersectObjects(bodies, true)[0]
    if (!hit) return
    const id = hit.object.userData.animal
    return {
      distance: hit.distance,
      cell: this.current?.animal.id === id ? this.current.route.at(-1) : this.models.get(id).cell,
    }
  }
  show(state) {
    const s = this.scene,
      now = performance.now()
    if (state && !this.current) {
      this.start = now
      this.current = state
      this.sync(s.view.world.animals)
      s.panKeys.clear()
    }
    if (!state && this.current) {
      const m = this.models.get(this.current.animal.id)
      if (m) {
        m.pulse.visible = false
        m.pulse.scale.setScalar(1)
        m.body.scale.setScalar(1)
        m.body.rotation.z = 0
      }
      this.fx = null
      this.current = null
      this.sync(s.view.world.animals)
    }
    this.current = state
    this.tick = now
    this.awaitingShadow = !!state
    s.renderer.shadowMap.needsUpdate = true
    s.dirty = true
  }
  animate(now) {
    const s = this.scene,
      t = s.reduced ? 0 : now / 1000,
      c = this.current
    this.moving = false
    for (const [home, m] of this.models) {
      if (!m.root.visible) continue
      if (m.travel) {
        const p = Math.max(0, Math.min(1, (now - m.travel.start) / m.travel.duration))
        const turn = Math.min(1, p * 3.5)
        m.root.rotation.y = m.travel.yaw + m.travel.turn * turn * turn * (3 - 2 * turn)
        m.root.position.lerpVectors(m.travel.from, m.travel.to, p * p * (3 - 2 * p))
        if (m.kind !== 'moth' && m.kind !== 'ray')
          m.root.position.y += 0.074 * Math.abs(Math.sin(3 * Math.PI * p))
        const pos = m.root.position
        const point = s.screen(pos.x, pos.y + 0.55, pos.z)
        const pad = (s.h / s.distance()) * 3
        if (
          point.visible &&
          point.x > -pad &&
          point.x < s.w + pad &&
          point.y > -pad &&
          point.y < s.h + pad
        ) {
          s.dirty = true
          if (p < 1) this.moving = true
        }
        if (p >= 1) m.travel = null
      }
      const f = t * 4 + home
      m.body.position.y = (m.kind === 'moth' || m.kind === 'ray' ? 0.093 : 0.019) * Math.sin(f)
      if (m.kind === 'hare' && m.travel) m.body.position.y += 0.184 * Math.abs(Math.sin(f * 2))
      if (m.kind === 'owl') m.body.position.y += 0.13 + 0.052 * Math.sin(f)
      m.body.rotation.x =
        (m.activity === 'graze' || m.activity === 'feed' ? 0.36 + 0.16 * Math.sin(f) : 0) +
        Math.sin(f * 0.61) * 0.046
      const enemy = s.view.world.hunt?.opponents.find((f) => f.square === m.cell)
      if (enemy) {
        m.pulse.visible = true
        m.pulse.material.color.set(
          enemy.exposed
            ? '#72eabc'
            : enemy.square === s.view.world.hunt.enemy
              ? '#ffcd54'
              : '#f08a5c',
        )
        const aim = s.view.tiles[enemy.aim]
        if (aim)
          m.root.rotation.y = Math.atan2(aim.x - m.root.position.x, aim.z - m.root.position.z)
      }
      for (const [i, w] of m.wings.entries()) {
        if (m.kind === 'crab')
          w.rotation.z = (i === 0 ? -1 : 1) * (0.34 + Math.sin(f * 1.65) * 0.47)
        else if (m.kind === 'owl')
          w.rotation.z = (i === 0 ? -1 : 1) * (0.23 + 0.5 * (1 + Math.sin(2.7 * f)))
        else if (m.kind === 'moth')
          w.rotation.y = (i === 0 ? -1 : 1) * (0.35 + 0.45 * Math.cos(f * 2))
        else w.rotation.z = (i === 0 ? -1 : 1) * (0.21 + 0.23 * Math.cos(f))
      }
    }
    if (!c) return
    const m = this.models.get(c.animal.id)
    if (!m?.root.visible) {
      if (this.fx) {
        s.dirty = true
        if (now - this.fx.start > 440) this.fx = null
      }
      return
    }
    const last = s.view.tiles[c.route.at(-1)],
      p = s.hero.position
    const u = s.reduced ? 1 : T.MathUtils.clamp((now - this.start) / 420, 0, 1)
    if (u < 1) this.moving = true
    const q = u * (c.route.length - 1),
      a = s.view.tiles[c.route[Math.floor(q)]],
      b = s.view.tiles[c.route[Math.ceil(q)]]
    const dir = Math.atan2(last.x - p.x, last.z - p.z)
    if (!s.motion) s.hero.rotation.y = dir - 0.42
    m.root.rotation.y = dir + Math.PI + 0.52
    m.root.position.set(
      T.MathUtils.lerp(a.x, b.x, q % 1),
      terrainHeight(last) + 0.12 * Math.sin(u * Math.PI),
      T.MathUtils.lerp(a.z, b.z, q % 1),
    )
    if (this.awaitingShadow && u === 1) {
      s.renderer.shadowMap.needsUpdate = true
      this.awaitingShadow = false
    }
    const hunt = s.view.world.hunt
    m.root.visible = m.root.visible && hunt?.hp !== 0
    const foe = hunt?.opponents.find((f) => f.square === c.route.at(-1))
    m.pulse.material.color.set(
      foe?.exposed ? '#62ebc9' : !hunt || hunt.enemy === foe?.square ? '#ffbb53' : '#f08a5c',
    )
    m.pulse.visible = true
    if (this.fx) {
      const f = Math.min(1, (now - this.fx.start) / 440)
      m.body.rotation.z = (this.fx.hit ? 0.34 : -0.15) * Math.sin(Math.PI * f)
      m.pulse.scale.setScalar(1 + Math.sin(Math.PI * f) * 0.4)
      s.dirty = true
      if (f >= 1) this.fx = null
    }
    if (u < 1) s.dirty = true
  }
  update(next, prev) {
    if (!next || !prev || this.scene.reduced) return
    if (next.hp < prev.hp || next.flash.length || next.life < prev.life) {
      this.fx = { start: performance.now(), hit: next.hp < prev.hp, danger: next.flash }
    }
  }
  /** Resolve the forecast on the original world stones, after the clue layer. */
  paint(now) {
    if (!this.fx) return
    const s = this.scene,
      { ctx } = s
    const f = Math.min(1, (now - this.fx.start) / 440)
    const hit = this.fx.hit
    const cells = hit
      ? [s.view.world.hunt.enemy]
      : this.fx.danger.length
        ? this.fx.danger
        : [s.view.player]
    ctx.save()
    ctx.globalAlpha = 1 - f
    ctx.strokeStyle = hit ? '#fff2a8' : '#ff7057'
    ctx.lineWidth = 3
    ctx.shadowColor = hit ? '#ff893d' : '#a82b24'
    ctx.shadowBlur = 8
    for (const i of cells) {
      const t = s.view.tiles[i]
      if (!t) continue
      const p = s.screen(t.x, terrainHeight(t) + 0.15 + f * 0.42, t.z)
      if (!p.visible) continue
      const r = (s.h / s.distance()) * (0.31 + f * 0.46)
      ctx.beginPath()
      if (hit) {
        ctx.moveTo(p.x - r, p.y + r * 0.7)
        ctx.lineTo(p.x + r, p.y - r)
      } else ctx.ellipse(p.x, p.y, r, r * 0.53, 0, 0, 2 * Math.PI)
      ctx.stroke()
    }
    ctx.restore()
  }
}

const leg = new T.BoxGeometry()
function loomling() {
  const root = new T.Group()
  function add(g, color, x, y, z, w, h, d, roll = 0) {
    const piece = new T.Mesh(g, paint(color))
    piece.position.set(x, y, z)
    piece.scale.set(w, h, d)
    piece.rotation.z = roll
    root.add(piece)
  }
  add(round, '#38194e', 0, 0.38, 0, 0.72, 0.54, 0.7)
  for (const k of [-1, 1]) {
    add(round, '#fd965f', k * 0.121, 0.437, 0.3, 0.109, 0.113, 0.106)
    for (let i = -1; i <= 1; i++)
      add(leg, '#672c83', k * 0.328, 0.22, i * 0.182, 0.525, 0.085, 0.086, -k * 0.68)
  }
  return { root }
}
