import * as T from 'three'
import { terrainHeight } from '../valley.mjs'
import { index, chunk } from './terrain.mjs'
import { walkingActor } from '../cast.mjs'

/** The pauses in a round trip line up so neighbors meet each other at lunch. */
const rounds = [
  [136, 148, 140, 148, 0, 'meal', '#bd543a'],
  [145, 147, 141, 147, 0, 'chat', '#6386ae'],
  [150, 154, 143, 154, 4, 'mail', '#bd7938'],
  [138, 155, 138, 151, 7, 'meal', '#92618c'],
  [85, 41, 85, 46, 0, 'chat', '#a34b55'],
  [86, 51, 86, 46, 0, 'meal', '#377283'],
  [92, 48, 87, 48, 9, 'mail', '#a56c47'],
  [74, 57, 78, 57, 2, 'fish', '#35689c'],
  [76, 61, 79, 61, 7, 'fish', '#497069'],
]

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
  }
  tick(dt) {
    const s = this.scene
    if (!s.reduced) this.time += dt
    for (const [id, [ax, az, bx, bz, offset, activity, coat]] of rounds.entries()) {
      const length = Math.hypot(bx - ax, bz - az)
      const start = (s.reduced ? 7 : this.time + offset) % 25
      const f = Math.max(0, Math.min(1, start / 6, (18 - start) / 6))
      const x = ax + (bx - ax) * f,
        z = az + (bz - az) * f
      let a = this.actors.get(id)
      const n = index(Math.round(x), Math.round(z)),
        t = s.view.tiles[n]
      if (
        !t?.plot ||
        t.plot.blocked ||
        !s.stream.visible?.has(chunk(x, z)) ||
        s.view.world.interior ||
        s.view.world.hunt ||
        s.portrait ||
        Math.hypot(x - s.hero.position.x, z - s.hero.position.z) < 1.05
      ) {
        if (a) a.root.visible = false
        continue
      }
      if (!a) {
        a = resident(activity, coat)
        this.actors.set(id, a)
        s.scene.add(a.root)
      }
      a.root.visible = true
      a.root.position.set(x, terrainHeight(t), z)
      const walk = f > 0 && f < 1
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
