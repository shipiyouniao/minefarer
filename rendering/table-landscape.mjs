import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// The table sits above a little inlet. The shore is generated in camera space so a change
// in aspect ratio reveals more land, without stretching foliage or reducing the playing area.
const biomes = {
  classic: ['#257986', '#2d8e93', '#83b36d', '#bdcb71', '#156551', '#36895d', '#f6b64c'],
  twin: ['#365081', '#41618f', '#7484ad', '#a8adca', '#37486a', '#57588a', '#cd8ed6'],
  sonar: ['#124a67', '#17617b', '#6ea59a', '#9ec4a5', '#196063', '#26817b', '#72ded1'],
  survey: ['#346878', '#477e87', '#bb8b53', '#dab269', '#35695c', '#b96939', '#efb038'],
}

export function projector(tilt) {
  const cos = Math.cos(tilt),
    sin = Math.sin(tilt)
  const camera = new T.OrthographicCamera()
  camera.up.set(0, cos, sin)
  const fit = (w, h) => {
    const distance = 3 * Math.max(w, h) + 100
    camera.position.set(0, -distance * sin, distance * cos)
    camera.lookAt(0, 0, 0)
    Object.assign(camera, { left: 0, right: w, top: h, bottom: 0, near: 1, far: distance * 2 })
    camera.updateProjectionMatrix()
  }
  return { camera, cos, sin, fit }
}

export function scenery(scene) {
  const key = new T.DirectionalLight('#fff0c6', 2.25)
  key.position.set(-4, 6, 8)
  scene.add(key, new T.HemisphereLight('#fffaff', '#c4d1f3', 1.69))
}

export class Cove {
  constructor(projection) {
    this.lens = projection
    const scene = (this.scene = new T.Scene())
    scenery(scene)
    this.mat = new T.MeshStandardMaterial({ roughness: 0.93, flatShading: true })
    this.flat = new T.MeshBasicMaterial()
    this.geometries = {
      bed: new T.BoxGeometry(),
      slab: new RoundedBoxGeometry(1, 1, 1, 1, 0.08),
      sun: new T.CircleGeometry(0.5, 16),
      rock: new T.DodecahedronGeometry(0.5),
      pine: new T.ConeGeometry(0.5, 1, 7).rotateX(Math.PI / 2),
      ring: new T.RingGeometry(0.46, 0.5, 28),
    }
    this.groups = new Map()
    this.temp = new T.Object3D()
    this.tint = new T.Color()
  }
  draw(w, h, mode) {
    const key = w + ':' + h + mode
    if (this.key === key) return
    this.key = key
    const colors = biomes[mode] ?? biomes.classic
    const { cos, sin } = this.lens
    const cell = Math.max(26, Math.min(w, h) / 19)
    let seed = 537
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    const rows = new Map()
    const part = (name, tint, x, y, z, a, b, c, r = 0, lit = true) => {
      if (!rows.has(name)) rows.set(name, [])
      const item = this.temp
      item.position.set(x, y / cos, z)
      item.rotation.set(0, 0, r)
      item.scale.set(a, b, c)
      item.updateMatrix()
      rows.get(name).push([item.matrix.clone(), tint, lit])
    }
    const [ocean, shallow, grass, light, dark, mid, tip] = colors
    this.scene.background = new T.Color(ocean)
    for (let i = 0; i < 200; i++) {
      const x = random() * w,
        y = random() * h
      part(
        'bed',
        i % 6 === 0 ? '#78b6b0' : shallow,
        x,
        y,
        0,
        (0.2 + random()) * cell,
        cell * 0.038,
        0.2,
        0,
        false,
      )
      if (i % 5 === 0) part('ring', shallow, x, y, 0.1, cell * 1.4, cell * 0.52, 1, 0, false)
    }
    const shade = (x, y, z, s) =>
      part('sun', '#2f4c43', x + 0.12 * s, y - 0.03 * s, z, s, 0.48 * s, 1)
    const conifer = (x, y, z, s, c) => {
      shade(x, y, z + 0.12, 0.76 * s)
      part('slab', '#80523b', x, y, z + 0.24 * s, s * 0.15, s * 0.15, s * 0.51)
      for (let j = 0; j < 3; j++)
        part(
          'pine',
          j === 0 ? dark : j === 1 ? c : c === tip ? '#ffce63' : mid,
          x,
          y,
          z + s * (0.58 + 0.31 * j),
          s * (0.98 - 0.15 * j),
          s * (0.98 - 0.15 * j),
          s * (0.89 - 0.07 * j),
          j * 0.62,
        )
    }
    for (const dir of [-1, 1]) {
      const boundary = dir < 0 ? 0 : w
      for (let j = -2; j < h / cell + 2; j++) {
        const y = (j + 0.5) * cell
        const span =
          w * (0.125 + 0.029 * Math.cos(j * 0.74 + dir) + 0.019 * Math.sin(j * 2)) + cell * random()
        for (let k = 0; k * cell < span; k++) {
          const x = boundary - dir * (k + 0.5) * cell,
            s = cell
          const z = s * (0.3 + Math.floor(2.7 * (1 - (k * cell) / span)) * 0.31)
          part('slab', '#285969', x, y, s * 0.025, s * 1.55, s * 1.7, s * 0.09)
          part('slab', '#80634f', x, y, z / 2, s * 1.02, (s / cos) * 1.02, z)
          part(
            'slab',
            random() > 0.42 ? grass : light,
            x,
            y,
            z - 0.04 * s,
            s * 1.035,
            (s / cos) * 1.025,
            s * 0.17,
          )
          if (random() > 0.41)
            conifer(x, y, z, s * (0.72 + random() * 0.69), random() > 0.68 ? tip : mid)
          else
            for (let b = 0; b < 3; b++) {
              const a = s * (random() * 0.41 + 0.21)
              part(
                'rock',
                b ? '#999587' : '#737981',
                x + random() * s * 0.55 - s * 0.3,
                y + random() * s * 0.55 - s * 0.25,
                z,
                a,
                a,
                a * 1.13,
                b,
              )
            }
        }
        if (j % 3 === 0) {
          const x = boundary - dir * (span + cell * 0.65)
          part('sun', shallow, x, y, 0.09, cell * 1.4, cell * 0.55, 1, 0, false)
          part('rock', '#adb0a2', x, y, 1, 0.64 * cell, 0.6 * cell, cell * 0.59, j)
        }
      }
    }
    // A pair of mooring piers and small beacon lights break up the two coastlines.
    for (const dir of [-1, 1]) {
      const y = h * (dir === 1 ? 0.66 : 0.29)
      for (let j = 0; j < Math.ceil((0.245 * w) / (cell * 0.43)); j++) {
        const x = (dir === 1 ? w : 0) - dir * j * cell * 0.43
        part(
          'slab',
          j % 3 ? '#b5794a' : '#cb905c',
          x,
          y,
          cell * 0.52,
          cell * 0.414,
          cell * 1.62,
          cell * 0.22,
        )
        if (j % 4 === 1)
          for (const edge of [-1, 1]) {
            part(
              'slab',
              '#674232',
              x,
              y + edge * 0.6 * cell,
              cell * 0.41,
              0.23 * cell,
              0.23 * cell,
              cell * 1.05,
            )
            part(
              'slab',
              '#fdce77',
              x,
              y + edge * 0.6 * cell,
              cell * 1.04,
              0.19 * cell,
              0.19 * cell,
              cell * 0.28,
              0,
              false,
            )
          }
      }
    }
    for (const group of this.groups.values()) {
      this.scene.remove(group)
      group.dispose()
    }
    this.groups.clear()
    for (const [id, list] of rows) {
      const g = new T.InstancedMesh(
        this.geometries[id],
        list[0][2] ? this.mat : this.flat,
        list.length,
      )
      list.forEach(([m, t], i) => {
        g.setMatrixAt(i, m)
        g.setColorAt(i, this.tint.set(t))
      })
      g.frustumCulled = false
      this.scene.add(g)
      this.groups.set(id, g)
    }
  }
  dispose() {
    for (const g of this.groups.values()) g.dispose()
    for (const m of Object.values(this.geometries)) m.dispose()
    this.mat.dispose()
    this.flat.dispose()
  }
}
