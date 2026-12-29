import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { clamp } from './geometry.mjs'

const cube = new RoundedBoxGeometry(1, 1, 1, 2, 0.12)
const wheel = new T.CylinderGeometry(0.5, 0.5, 1, 16)
const head = new T.SphereGeometry(0.5, 14, 10)
const palette = new Map()
function model(v) {
  const root = new T.Group()
  function add(shape, color, x, y, z, w, h, l) {
    if (!palette.has(color))
      palette.set(color, new T.MeshStandardMaterial({ color, roughness: 0.7 }))
    const m = new T.Mesh(shape, palette.get(color))
    m.position.set(x, y, z)
    m.scale.set(w, h, l)
    m.castShadow = true
    root.add(m)
    return m
  }
  const brown = '#784527',
    oak = '#cf8545',
    dark = '#38303e',
    gold = '#ffd465'
  if (v.cart) {
    for (const x of [-0.29, 0.29])
      for (const z of [-0.22, 0.22]) {
        add(wheel, dark, x, 0.16, z, 0.29, 0.107, 0.29).rotation.z = Math.PI / 2
        add(wheel, gold, x * 1.2, 0.16, z, 0.122, 0.049, 0.122).rotation.z = Math.PI / 2
      }
    add(cube, brown, 0, 0.27, 0, 0.58, 0.1, 0.62)
    for (const s of [-1, 1]) {
      add(cube, v.color, 0.29 * s, 0.432, 0, 0.083, 0.352, 0.724)
      add(cube, oak, 0, 0.432, 0.321 * s, 0.566, 0.352, 0.078)
      add(cube, dark, 0.292 * s, 0.595, 0, 0.099, 0.063, 0.739)
      for (const k of [-1, 1]) add(cube, gold, 0.324 * s, 0.43, k * 0.298, 0.054, 0.364, 0.075)
    }
    if (v.rider) {
      add(head, '#ffd6aa', 0, 0.752, 0, 0.45, 0.414, 0.45)
      add(head, '#ffae3c', 0, 0.88, 0, 0.526, 0.317, 0.526)
      add(wheel, gold, 0, 0.855, 0, 0.64, 0.054, 0.64)
      for (const s of [-1, 1]) add(head, dark, 0.095 * s, 0.768, 0.193, 0.044, 0.073, 0.04)
    }
  } else {
    add(cube, brown, 0, 0.091, 0, 0.56, 0.165, 0.776)
    for (let i = -2; i <= 2; i++)
      add(cube, i % 2 ? '#d48a3d' : '#eaac59', 0, 0.192, i * 0.148, 0.57, 0.064, 0.132)
    for (const s of [-1, 1]) {
      add(cube, v.color, 0.29 * s, 0.21, 0, 0.09, 0.218, 0.7)
      add(cube, gold, 0.29 * s, 0.329, 0, 0.095, 0.04, 0.721)
      for (const k of [-1, 1]) {
        add(cube, v.color, 0.147 * s, 0.207, k * 0.397, 0.346, 0.237, 0.107).rotation.y =
          0.409 * k * s
        add(head, gold, 0.24 * s, 0.29, k * 0.33, 0.099, 0.1, 0.1)
      }
    }
    add(cube, gold, 0, 0.296, 0.478, 0.084, 0.27, 0.088)
    if (v.caption) {
      add(cube, brown, 0, 0.597, -0.113, 0.043, 0.74, 0.042)
      add(cube, v.color, 0.18, 0.832, -0.112, 0.38, 0.245, 0.067)
      add(cube, gold, 0, 0.986, -0.113, 0.067, 0.064, 0.072)
    }
  }
  return root
}

/** Vessels keep a separate pose from the terrain. The simulation sends accepted paths only. */
export class Fleet {
  constructor(view, height) {
    this.s = view
    this.height = height
    this.models = []
  }
  draw(frame) {
    this.stop()
    const ships = frame.fleet ?? []
    const key = JSON.stringify(
      ships.map(({ color, cart, rider, caption }) => [color, cart, rider, caption]),
    )
    if (key !== this.key) {
      for (const m of this.models) m.removeFromParent()
      this.models = ships.map(model)
      for (const m of this.models) this.s.scene.add(m)
      this.key = key
    }
    this.s.hero.visible = !frame.convoy
    this.s.shadow.visible = !frame.convoy && !frame.onboard
    ships.forEach((v, i) => {
      const t = frame.tiles[v.index],
        m = this.models[i]
      m.userData.index = t.i
      m.scale.setScalar(v.parked ? 0.55 : 1)
      m.position.set(t.x + (v.parked ? 0.2 : 0), this.height(t), t.z)
      m.rotation.set(0, v.cart ? -0.43 : 0.35, 0)
    })
  }
  pick(ray) {
    const h = ray.intersectObjects(this.models, true)[0]
    if (h) return { distance: h.distance, index: h.object.parent.userData.index }
  }
  sail(paths) {
    this.stop()
    const s = this.s
    const duration = Math.max(0, ...paths.map((p) => (p.path.length - 1) * p.pace))
    if (!duration || s.reduced) return Promise.resolve()
    s.dirty = true
    return new Promise((resolve) => {
      this.trip = {
        paths,
        duration,
        ms: clamp(duration * 147, 380, 3500),
        start: performance.now(),
        resolve,
      }
    })
  }
  stop() {
    if (!this.trip) return
    this.trip.resolve()
    this.trip = null
    this.s.dirty = true
  }
  animate(now) {
    const s = this.s,
      trip = this.trip
    if (!trip) return
    const u = clamp((now - trip.start) / trip.ms, 0, 1)
    for (const [i, route] of trip.paths.entries()) {
      const m = this.models[i]
      if (!m || route.path.length < 2) continue
      const j = Math.min(route.path.length - 1, (trip.duration * u) / route.pace)
      const k = Math.min(Math.floor(j), route.path.length - 2)
      const a = s.view.tiles[route.path[k]],
        b = s.view.tiles[route.path[k + 1]]
      const z = j - k
      const cart = s.view.fleet[i].cart
      const y = T.MathUtils.lerp(this.height(a), this.height(b), z)
      m.position.set(
        T.MathUtils.lerp(a.x, b.x, z),
        y + Math.sin(j * Math.PI) * 0.04,
        T.MathUtils.lerp(a.z, b.z, z),
      )
      m.rotation.y = Math.atan2(b.x - a.x, b.z - a.z)
      if (!cart) m.rotation.z = Math.sin(j * Math.PI) * 0.093
      if (s.view.onboard) {
        s.hero.position.copy(m.position)
        s.hero.position.y += 0.19
        s.hero.rotation.y = m.rotation.y
      }
    }
    s.dirty = true
    if (u === 1) this.stop()
  }
  drawRoutes() {
    const s = this.s,
      c = s.ctx,
      f = s.view,
      unit = s.h / s.distance()
    c.save()
    for (const [i, m] of this.models.entries()) {
      const ship = f.fleet[i]
      if (!ship.caption) continue
      const p = s.screen(m.position.x, m.position.y + (s.top ? 0.34 : 0.93), m.position.z)
      const size = clamp(unit * 0.45, 11, 19)
      p.y -= s.top ? size * 0.46 : 3
      const w = (ship.parked ? 1.1 : 0.69) * size
      c.fillStyle = ship.color
      c.strokeStyle = '#fff6dc'
      c.lineWidth = 1.5
      c.beginPath()
      c.roundRect(p.x - w, p.y - size * 0.63, w * 2, size * 1.26, size * 0.45)
      c.fill()
      c.stroke()
      c.fillStyle = 'white'
      c.font = 'bold ' + size + 'px system-ui'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText(ship.caption, p.x, p.y)
      s.labelHits.push({ index: ship.index, x: p.x, y: p.y, w, h: size * 0.7 })
    }
    if (f.collision != null) {
      const t = f.tiles[f.collision],
        p = s.screen(t.x, 0.49, t.z)
      c.beginPath()
      c.arc(p.x, p.y, clamp(unit * 0.44, 12, 31), 0, Math.PI * 2)
      c.lineWidth = 4
      c.strokeStyle = '#f53231'
      c.stroke()
    }
    c.restore()
  }
}
