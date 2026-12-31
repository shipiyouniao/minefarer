import * as T from 'three'
import { terrainHeight } from '../valley.mjs'

/** A curling band of gold talismans. All strokes share one draw call per visible chest. */
function band() {
  const points = [],
    colors = []
  const stroke = (a, b, color) => {
    for (const [angle, y, r = 0.474] of [a, b]) {
      points.push(Math.sin(angle) * r, y, Math.cos(angle) * r)
      colors.push(...color)
    }
  }
  const gold = [1, 0.82, 0.33],
    aqua = [0.33, 1, 0.95]
  for (let j = 0; j < 8; j++) {
    const a = (Math.PI * j) / 4
    const top = [a, 0.12],
      low = [a, -0.12],
      left = [a - 0.172, 0],
      right = [a + 0.172, 0]
    stroke(top, left, gold)
    stroke(left, low, gold)
    stroke(low, right, gold)
    stroke(right, top, gold)
    stroke([a - 0.08, 0.029], [a + 0.08, -0.029], aqua)
    stroke([a, 0.07], [a, -0.07], aqua)
    for (const k of [-1, 1]) stroke([a + 0.21, 0.024 * k], [a + 0.57, 0.024 * k], gold)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return new T.LineSegments(
    g,
    new T.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }),
  )
}

/** Follow the chunk visibility list, leaving gameplay and picking with the chest underneath. */
export class Seals {
  active = new Map()
  pool = []
  constructor(parent) {
    this.parent = parent
  }
  sync(tiles, view, now, reduced) {
    for (const [i, m] of this.active) {
      if (view.tiles[i]?.icon === 'sealed-chest' && tiles.includes(view.tiles[i])) continue
      this.active.delete(i)
      if (!reduced && view.tiles[i]?.icon === 'treasure' && tiles.includes(view.tiles[i])) {
        m.userData.release = now
      } else m.visible = false
    }
    for (const t of tiles) {
      if (t.icon !== 'sealed-chest' || this.active.has(t.i)) continue
      let m = this.pool.find((v) => !v.visible)
      if (!m) {
        m = band()
        this.parent.add(m)
        this.pool.push(m)
      }
      this.active.set(t.i, m)
      m.visible = true
      m.position.set(t.x, terrainHeight(t) + 0.52, t.z)
      m.userData.base = m.position.y
      m.userData.release = null
    }
  }
  dispose() {
    for (const band of this.pool) {
      band.removeFromParent()
      band.material.dispose()
      band.geometry.dispose()
    }
    this.active.clear()
    this.pool.length = 0
  }
  animate(now, reduced) {
    for (const m of this.pool) {
      if (!m.visible) continue
      const time = reduced ? 0 : now * 0.001
      const u =
        m.userData.release === null
          ? 0
          : reduced
            ? 1
            : Math.min(1, (now - m.userData.release) / 550)
      m.visible = u < 1
      m.material.opacity = 1 - u
      m.scale.setScalar(1 + u * 0.32)
      m.rotation.set(0.22, time * 0.68, 0.105)
      m.position.y = m.userData.base + 0.06 * Math.sin(time * 2) + u * 0.44
    }
  }
}
