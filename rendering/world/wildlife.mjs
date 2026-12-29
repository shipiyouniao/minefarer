import * as T from 'three'
import { terrainHeight } from '../valley.mjs'

const round = new T.SphereGeometry(0.5, 18, 12),
  tip = new T.ConeGeometry(0.5, 1, 9)
const hoop = new T.TorusGeometry(0.5, 0.035, 8, 32)
const paints = new Map()
function paint(color) {
  if (!paints.has(color)) paints.set(color, new T.MeshStandardMaterial({ color, roughness: 0.55 }))
  return paints.get(color)
}

/** Tiny woodland and wetland dioramas. Local +Z points toward the traveler. */
function miniature(d) {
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
    m.castShadow = true
    m.userData.home = d.home
    body.add(m)
    return m
  }
  const eyes = (x, y, z, r) => {
    for (const k of [-1, 1]) {
      part(dark, k * x, y, z, r, r * 1.38, r * 0.72)
      part('#ffffff', k * x - 0.013, y + 0.018, z + r * 0.32, r * 0.34, r * 0.39, r * 0.24)
    }
  }
  if (kind === 'fox') {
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
    this.current = null
  }
  sync(animals) {
    for (const m of this.models.values()) m.root.visible = false
    for (const d of animals) {
      if (!this.models.has(d.home)) {
        const m = miniature(d)
        this.models.set(d.home, m)
        this.scene.scene.add(m.root)
      }
      const m = this.models.get(d.home)
      const t = this.scene.view.tiles[d.home]
      m.root.position.set(t.x, terrainHeight(t), t.z)
      m.root.visible = true
      m.root.rotation.y = -0.42
    }
  }
  pick(ray) {
    const bodies = []
    for (const m of this.models.values()) if (m.root.visible) bodies.push(m.body)
    const hit = ray.intersectObjects(bodies, true)[0]
    if (hit) return { distance: hit.distance, home: hit.object.userData.home }
  }
  show(state) {
    const s = this.scene,
      now = performance.now()
    if (state && !this.current) {
      this.start = now
      this.heading = s.hero.rotation.y
      this.old = s.focus.clone()
      // Follow mode compares this point to the ground plane, even when motion is reduced.
      s.focus.copy(s.hero.position).setY(0)
      s.panKeys.clear()
    }
    if (!state && this.current) {
      const m = this.models.get(this.current.home)
      m.pulse.visible = false
      m.body.scale.setScalar(1)
      m.body.rotation.z = 0
      s.hero.rotation.y = this.heading
      s.focus.copy(this.old)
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
    for (const [home, m] of this.models) {
      if (!m.root.visible) continue
      const f = t * 4 + home
      m.body.position.y = (m.kind === 'moth' || m.kind === 'ray' ? 0.093 : 0.019) * Math.sin(f)
      m.body.rotation.x = Math.sin(f * 0.61) * 0.046
      for (const [i, w] of m.wings.entries()) {
        if (m.kind === 'moth') w.rotation.y = (i === 0 ? -1 : 1) * (0.35 + 0.45 * Math.cos(f * 2))
        else w.rotation.z = (i === 0 ? -1 : 1) * (0.21 + 0.23 * Math.cos(f))
      }
    }
    if (!c) return
    const m = this.models.get(c.home)
    const last = s.view.tiles[c.route.at(-1)],
      p = s.hero.position
    const u = s.reduced ? 1 : T.MathUtils.clamp((now - this.start) / 420, 0, 1)
    const q = u * (c.route.length - 1),
      a = s.view.tiles[c.route[Math.floor(q)]],
      b = s.view.tiles[c.route[Math.ceil(q)]]
    const dir = Math.atan2(last.x - p.x, last.z - p.z)
    s.hero.rotation.y = dir - 0.42
    m.root.rotation.y = dir + Math.PI + 0.52
    const progress = s.reduced ? 1 : T.MathUtils.clamp((now - this.tick) / 440, 0, 1)
    const phase = Math.sin(Math.PI * progress),
      hop = c.taken ? 0.29 : c.dealt ? -0.17 : 0
    m.root.position.set(
      T.MathUtils.lerp(a.x, b.x, q % 1) - Math.sin(dir) * phase * hop,
      terrainHeight(last) + 0.12 * phase,
      T.MathUtils.lerp(a.z, b.z, q % 1) - Math.cos(dir) * phase * hop,
    )
    m.body.rotation.z = c.tell === 'winded' ? 0.49 : c.tell === 'charge' ? -0.16 : 0
    m.body.scale.setScalar(c.won ? Math.max(0.001, 1 - progress) : 1)
    // The sun uses a cached shadow map. Refresh once at the final pose after a chase or win.
    if (this.awaitingShadow && u === 1 && progress === 1) {
      s.renderer.shadowMap.needsUpdate = true
      this.awaitingShadow = false
    }
    m.pulse.visible = !c.won || progress < 1
    m.pulse.material.color.set(
      c.won ? '#ffd253' : c.taken ? '#f7341e' : c.tell === 'winded' ? '#70fcff' : '#faad32',
    )
    m.pulse.material.opacity = 0.74 - 0.32 * phase
    m.pulse.scale.setScalar(0.89 + phase * 0.51)
    if (u < 1 || progress < 1) s.dirty = true
  }
  frame() {
    const s = this.scene,
      h = s.hero.position,
      e = s.view.tiles[this.current.route.at(-1)],
      camera = s.camera
    const dx = e.x - h.x,
      dz = e.z - h.z
    const center = s.aim.set(
      (h.x + e.x) * 0.5,
      h.y + (s.h < 530 ? -0.38 : s.w < 580 ? -0.18 : 0.27),
      (h.z + e.z) * 0.5,
    )
    const r = Math.max(s.h < 530 ? 7 : 5.45, 4.5 / camera.aspect)
    camera.position
      .set(-dz * 0.88 + 0.08 * dx, 0.47, dx * 0.88 + 0.08 * dz)
      .multiplyScalar(r)
      .add(center)
    camera.lookAt(center)
    camera.updateMatrixWorld()
  }
}
