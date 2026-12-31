import * as T from 'three'
import { terrainHeight } from '../valley.mjs'
import { index, chunk } from './terrain.mjs'
import { walkingActor } from '../cast.mjs'

/** Attach work props once to a resident, never to a global update loop. */
function resident(activity, coat) {
  const actor = walkingActor(activity, coat)
  const hand = actor.limbs[1].arm
  const item = new T.Group()
  item.position.set(0.02, -0.13, 0.344)
  hand.add(item)
  const wood = new T.MeshStandardMaterial({ color: '#6e412f' })
  const amber = new T.MeshStandardMaterial({ color: '#f2b74c' })
  const china = new T.MeshStandardMaterial({ color: '#ffefbd' })
  const block = (g, m, x, y, z) => {
    const o = new T.Mesh(g, m)
    o.position.set(x, y, z)
    item.add(o)
    return o
  }
  if (activity === 'fish') {
    block(new T.CylinderGeometry(0.012, 0.023, 1.5, 6), wood, 0, 0, 0.65).rotation.x = Math.PI / 2
    block(new T.CylinderGeometry(0.006, 0.006, 1.44, 5), china, 0, -0.72, 1.4)
    block(new T.SphereGeometry(0.047, 7, 4), amber, 0, -1.42, 1.4)
  } else if (activity === 'meal') {
    block(new T.CylinderGeometry(0.14, 0.07, 0.1, 9), china, 0, 0.018, 0)
    block(new T.SphereGeometry(0.124, 9, 6), amber, 0, 0.052, 0).scale.y = 0.43
  } else if (activity === 'mail') {
    block(new T.BoxGeometry(0.36, 0.25, 0.22), wood, 0, 0, 0.06)
    block(new T.BoxGeometry(0.056, 0.26, 0.23), amber, 0, 0, 0.06)
  }
  return { ...actor, item }
}

/** The town clock advances only in the running scene. Offscreen residents cost no draw calls. */
export class Residents {
  constructor(scene) {
    this.scene = scene
    this.actors = new Map()
    this.time = 0
    this.talking = null
  }
  positions() {
    const occupied = new Map()
    for (const [id, a] of this.actors) if (a.root.visible) occupied.set(a.cell, id)
    return occupied
  }
  pick(ray) {
    let closest
    for (const a of this.actors.values()) {
      if (!a.root.visible) continue
      const hit = ray.intersectObject(a.root, true)[0]
      if (hit && (!closest || hit.distance < closest.distance))
        closest = { distance: hit.distance, cell: a.cell }
    }
    return closest
  }
  tick(dt) {
    const s = this.scene
    if (!s.reduced) this.time += dt
    const reserved = new Set(s.motion?.path ?? [s.view.player])
    for (const [id, person] of (s.view.world.residents ?? []).entries()) {
      const {
        job: activity,
        coat,
        routine: [ax, az, bx, bz, offset],
      } = person
      const length = Math.hypot(bx - ax, bz - az)
      let a = this.actors.get(id)
      // Pause only the neighbor being addressed. The other routines continue around them.
      const speaking = this.talking === id
      const start = s.reduced
        ? 7
        : a
          ? (a.start + (speaking ? 0 : dt)) % 25
          : (this.time + offset) % 25
      const f = Math.max(0, Math.min(1, start / 6, (18 - start) / 6))
      let x = ax + (bx - ax) * f,
        z = az + (bz - az) * f
      let n = index(Math.round(x), Math.round(z)),
        t = s.view.tiles[n]
      if (speaking && a) {
        n = a.cell
        t = s.view.tiles[n]
        x = a.root.position.x
        z = a.root.position.z
      } else if (
        reserved.has(n) ||
        Math.hypot(x - s.hero.position.x, z - s.hero.position.z) < 0.86
      ) {
        const neighbor = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]
          .map(([dx, dz]) => s.view.tiles[index(Math.round(x) + dx, Math.round(z) + dz)])
          .find(
            (b) =>
              b?.plot &&
              !b.plot.blocked &&
              !b.plot.shop &&
              !b.icon &&
              !reserved.has(b.i) &&
              b.kind === 'open',
          )
        if (neighbor) {
          t = neighbor
          n = t.i
          x = t.x
          z = t.z
        }
      }
      if (
        !t?.plot ||
        t.plot.blocked ||
        !s.stream.visible?.has(chunk(x, z)) ||
        s.view.world.interior ||
        s.view.world.hunt ||
        s.portrait
      ) {
        if (a) a.root.visible = false
        continue
      }
      if (!a) {
        a = resident(activity, coat)
        this.actors.set(id, a)
        s.scene.add(a.root)
      }
      a.start = start
      if (a.cell !== n || !a.root.visible) s.dirty = true
      a.cell = n
      reserved.add(n)
      a.root.visible = true
      const distance = Math.hypot(x - a.root.position.x, z - a.root.position.z)
      if (!s.reduced && distance < 2.25 && distance > 0.001) {
        const portion = Math.min(1, (dt * 3.2) / distance)
        x = a.root.position.x + (x - a.root.position.x) * portion
        z = a.root.position.z + (z - a.root.position.z) * portion
        s.dirty = true
      }
      a.root.position.set(x, terrainHeight(t), z)
      const walk = !speaking && ((f > 0 && f < 1) || distance > 0.1)
      a.root.rotation.y = walk
        ? Math.atan2(bx - ax, bz - az) + (start > 12 ? Math.PI : 0)
        : activity === 'fish'
          ? Math.PI / 2
          : id < 2
            ? id
              ? -0.78
              : 2.35
            : id === 4
              ? Math.PI / 2
              : id === 5
                ? -Math.PI / 2
                : 0
      if (speaking) {
        a.root.rotation.y = Math.atan2(s.hero.position.x - x, s.hero.position.z - z)
        if (!s.motion) s.hero.rotation.y = a.root.rotation.y + Math.PI
      }
      const now = s.reduced ? 0 : this.time * 1000
      const beat = (now * length) / 6
      a.pose(beat, walk ? Math.sin(beat * 0.021) : 0, walk, 0.26, s.reduced)
      a.item.visible = activity === 'mail' || (!walk && f === 1)
      const hand = a.limbs[1].arm
      if (!walk && activity === 'chat') hand.rotation.x = -0.93 + 0.28 * Math.sin(now * 0.003)
      if (!walk && activity === 'meal') {
        hand.rotation.x = -0.69 - 0.29 * Math.sin(now * 0.0029)
        a.head.rotation.x = -0.12 + 0.095 * Math.sin(now * 0.0029)
      } else if (!walk && activity === 'fish') {
        hand.rotation.x = -0.47 + 0.08 * Math.sin(now * 0.0027)
      }
      a.item.quaternion.copy(hand.quaternion).invert()
    }
  }
  hide() {
    for (const a of this.actors.values()) a.root.visible = false
  }
}
