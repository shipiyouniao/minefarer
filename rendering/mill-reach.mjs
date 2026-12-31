import * as T from 'three'
import { walkingActor } from './cast.mjs'
import { vesselModel } from './vessels.mjs'

/** The mill sits at the head of the flume. No decoration is part of a walkable tile. */
export class MillReach {
  constructor(scene, batch, { cube, block, timber, diamond, glass }) {
    const root = (this.root = new T.Group())
    const wheel = (this.wheel = new T.Group())
    root.add(wheel)
    scene.add(root)
    const wood = '#87472d',
      edge = '#5e3540',
      light = '#e6a359',
      metal = '#33455a',
      gold = '#ffce62'
    const bed = batch(root),
      b = batch(wheel)
    wheel.position.set(32.35, 1.43, 3.65)
    wheel.rotation.y = -0.27
    for (const side of [-1, 1]) {
      bed.add(block, wood, 32.35 + side * 0.71, 1.04, 3.65 + side * 0.19, 0.24, 2.86, 0.31)
      bed.add(block, metal, 32.35 + side * 0.71, 2.31, 3.65 + side * 0.19, 0.29, 0.24, 0.34)
      b.add(timber, metal, side * 0.45, 0, 0, 0.63, 0.16, 0.63, 0, 0, Math.PI / 2)
      b.add(timber, gold, side * 0.55, 0, 0, 0.29, 0.095, 0.29, 0, 0, Math.PI / 2)
    }
    b.add(timber, wood, 0, 0, 0, 0.38, 2, 0.38, 0, 0, Math.PI / 2)
    for (let j = 0; j < 16; j++) {
      const a = (j * Math.PI) / 8,
        c = Math.cos(a),
        s = Math.sin(a)
      b.add(block, j % 2 ? light : wood, 0, c * 1.55, s * 1.55, 1.17, 0.51, 0.11, 0, a)
      for (const side of [-1, 1]) {
        b.add(block, edge, side * 0.43, c * 1.38, s * 1.38, 0.11, 0.19, 0.61, 0, a)
        b.add(diamond, gold, side * 0.51, c * 1.37, s * 1.37, 0.081, 0.13, 0.13, 0, a)
        if (j % 2 === 0) b.add(block, wood, side * 0.38, c * 0.72, s * 0.72, 0.13, 1.31, 0.15, 0, a)
      }
    }
    b.finish()
    // Seven stars carved into the bow of the unfinished hull, still propped up out of water.
    for (const x of [29.5, 30.65, 31.8]) {
      bed.add(block, edge, x, 0.36, 26.27, 0.21, 1.54, 0.22)
      bed.add(block, wood, x, 1.04, 26.27, 0.27, 0.23, 1.84)
    }
    for (let j = -5; j <= 5; j++) {
      const d = Math.abs(j) / 5
      bed.add(
        block,
        light,
        30.65 + j * 0.315,
        1.21 + 0.35 * d * d,
        26.27,
        0.32,
        0.18,
        1.43 - 0.92 * d * d,
      )
      for (const side of [-1, 1]) {
        bed.add(
          block,
          wood,
          30.65 + j * 0.315,
          1.39 + 0.35 * d * d,
          26.27 + side * (0.67 - 0.46 * d * d),
          0.34,
          0.43,
          0.141,
          side * 0.18 * j,
        )
      }
      if (Math.abs(j) <= 3)
        bed.add(
          diamond,
          gold,
          30.65 + j * 0.315,
          1.47 + 0.35 * d * d,
          27.03 - 0.46 * d * d,
          0.145,
          0.145,
          0.064,
          0,
          0,
          0,
          glass,
        )
    }
    // Two lifting cranes and the workshop awning distinguish the high bank.
    for (const x of [20.7, 32.9]) {
      const z = x === 20.7 ? 26.4 : 15.8
      for (const sign of [-1, 1])
        bed.add(block, wood, x + sign * 0.34, 1.06, z, 0.17, 3.04, 0.22, 0, 0, sign * 0.19)
      bed.add(block, edge, x, 2.61, z, 0.27, 0.21, 2.22)
      bed.add(block, metal, x, 2.05, z + 0.92, 0.052, 1.1, 0.052)
      bed.add(timber, gold, x, 1.51, z + 0.92, 0.22, 0.28, 0.22)
    }
    // A canvas work shelter at the high quay, facing the flume.
    for (const x of [24.3, 25.36])
      for (const z of [3.75, 5.45]) {
        bed.add(timber, wood, x, 1.25, z, 0.18, 3.8, 0.18)
        bed.add(block, light, x, 2.13, z, 0.3, 0.19, 0.32)
      }
    for (let j = 0; j < 7; j++)
      bed.add(
        block,
        j % 2 ? '#ffda94' : '#c75436',
        24.87,
        3.16,
        3.52 + j * 0.35,
        1.85,
        0.16,
        0.354,
        0,
        0,
        0.15,
      )
    bed.add(block, wood, 24.88, 2.03, 4.6, 1.77, 0.15, 2.16)
    // Pilings and lanterns along the outer bends leave the crossing lanes clear.
    for (const [x, z, y] of [
      [1.3, 20, 0],
      [8, 19.1, 0],
      [9, 26.4, 0],
      [3, 7, 0],
      [13.7, 10, 0],
      [15, 24.6, 0.2],
      [21.7, 2.2, 1],
      [17, 11, 1],
      [32.7, 21, 1],
      [34, 5.4, 2],
      [34, 15, 2],
    ]) {
      bed.add(timber, wood, x, 0.24 + y / 2, z, 0.18, 1.21 + y, 0.18)
      bed.add(block, edge, x, 0.89 + y, z, 0.37, 0.11, 0.37)
      bed.add(block, '#ffe287', x, 1.14 + y, z, 0.26, 0.4, 0.26, 0, 0, 0, glass)
      bed.add(block, metal, x, 1.39 + y, z, 0.45, 0.12, 0.45)
      bed.add(diamond, gold, x, 1.51 + y, z, 0.13, 0.23, 0.13)
    }
    this.actors = new Map()
    bed.finish()
    this.boats = []
  }

  sync(view, prev, reduced) {
    if (!this.boats.length) {
      const posts = view.tiles.filter((t) => t.icon === 'moored' || t.icon === 'moored-free')
      for (const post of posts) {
        const west = post.x < view.width / 2
        const hull = vesselModel({ color: west ? '#2f9193' : '#c45337', caption: true })
        hull.scale.set(1.42, 1.42, 1.42)
        hull.rotation.y = west ? 0 : Math.PI / 2
        hull.position.set(west ? 0.27 : post.x, -0.28, west ? post.z : 27.87)
        this.root.add(hull)
        this.boats.push({ post: post.i, hull, west })
      }
    }
    for (const boat of this.boats) {
      const { hull, post } = boat
      const free = view.tiles[post].icon === 'moored-free'
      if (!free) {
        hull.visible = true
        boat.start = undefined
      } else if (!reduced && prev?.mill && prev.tiles[post].icon === 'moored')
        boat.start = performance.now()
      else if (reduced || boat.start === undefined) hull.visible = false
    }
  }
  // A cutaway never overwrites the player's pan, zoom, heading or tracking preference.
  shot(camera, hero, scene) {
    const end = scene === 'lane-end'
    const pair = end || scene === 'lane-entry'
    const span = Math.max(end ? 10.2 : 8, (pair ? 6.25 : 5.0) / camera.aspect)
    const { x, y, z } = hero.position
    const partner = this.actors.get(scene === 'lane-lend' ? 'boatshop' : 'nia')
    const p = partner?.root.visible ? partner.root.position : hero.position
    const heading = end ? 2.95 : pair ? 0.14 : Math.atan2(p.x - x, p.z - z) - 1.87
    const cx = pair ? x + (end ? -0.66 : 0) : (p.x + x) * 0.5
    const cz = pair ? z + (end ? 0.29 : -0.32) : (p.z + z) * 0.5
    camera.position.set(
      cx + Math.sin(heading) * span * 0.79,
      y + span * 0.64,
      cz + Math.cos(heading) * span * 0.79,
    )
    camera.lookAt(cx, y + (camera.aspect < 0.9 ? 0.15 : 0.55), cz)
    camera.updateMatrixWorld()
  }

  act(now, reduced, cue, view, hero) {
    const scene = cue?.scene
    if (this.script !== scene) {
      for (const a of this.actors.values()) a.root.visible = false
      this.script = scene
      const roles =
        scene === 'lane-entry'
          ? ['nia', 'sander']
          : scene === 'lane-lend'
            ? ['boatshop']
            : scene === 'lane-end'
              ? ['sander', 'nia']
              : scene
                ? ['nia']
                : []
      const here = view.tiles[view.player]
      const distance = (t) => Math.abs(t.x - here.x) + Math.abs(t.z - here.z)
      const cost = (t) => distance(t) + (t.number ? 2 : 0) + (t.x === here.x ? 2 : 0)
      // A narrow quay may only have numbered squares available during dialogue.
      const room = view.tiles
        .filter(
          (t) =>
            t !== here &&
            t.kind === 'open' &&
            !t.icon &&
            !t.loose &&
            distance(t) <= 2 &&
            Math.abs((t.rise ?? 0) - (here.rise ?? 0)) < 0.4,
        )
        .sort((a, b) => cost(a) - cost(b))
      for (const [j, role] of roles.entries()) {
        // Stage the siblings to either side of the player, even on the narrow mill landing.
        const side = j ? 1 : -1
        const dz = scene === 'lane-end' ? 1 : -1
        const spot =
          roles.length === 2
            ? room.findIndex((t) => t.x === here.x + side && t.z === here.z + dz)
            : -1
        const [mark] = room.splice(Math.max(0, spot), 1)
        if (!mark) break
        if (!this.actors.has(role)) {
          const actor =
            role === 'sander'
              ? walkingActor('boatshop', '#147773')
              : role === 'boatshop'
                ? walkingActor(role, '#284875')
                : walkingActor(role)
          this.actors.set(role, actor)
          this.root.add(actor.root)
        }
        const a = this.actors.get(role)
        a.root.visible = true
        a.root.position.set(mark.x, (mark.rise ?? 0) + 0.06, mark.z)
      }
    }
    if (!cue) return
    for (const [role, a] of this.actors) {
      if (!a.root.visible) continue
      const p = a.root.position
      const angle = Math.atan2(hero.position.x - p.x, hero.position.z - p.z)
      a.root.rotation.y = angle
      if (cue.cast === role) hero.rotation.y = angle + Math.PI
      a.pose(
        now,
        0,
        false,
        0.33,
        reduced,
        false,
        role === 'sander' && cue.cast === role ? { ...cue, cast: 'boatshop' } : cue,
      )
    }
  }
  animate(now, reduced, cue, view, hero) {
    this.act(now, reduced, cue, view, hero)
    if (!reduced) this.wheel.rotation.x = now * 0.00031
    for (const boat of this.boats) {
      const { hull, start, west } = boat
      if (!hull.visible) continue
      const u =
        start === undefined ? 0 : reduced ? 1 : Math.min(1, Math.max(0, (now - start) / 2400))
      const travel = u * u * (3 - 2 * u)
      hull.position.x = west ? 0.27 : 27 + 10.5 * travel
      hull.position.z = west ? 11 + 15 * travel : 27.87
      hull.position.y = -0.28 + (reduced ? 0 : 0.026 * Math.sin(now * 0.003 + boat.post))
      hull.rotation.z = reduced ? 0 : 0.056 * Math.sin(now * 0.0029 + boat.post)
      hull.scale.setScalar(1.42 * Math.min(1, (1 - u) * 5))
      if (u === 1) hull.visible = false
    }
  }
  pick(ray) {
    for (const { hull, post, start } of this.boats) {
      if (!hull.visible || start !== undefined) continue
      const hit = ray.intersectObject(hull, true)[0]
      if (hit) return { index: post, distance: hit.distance }
    }
  }
  dispose() {
    this.root.removeFromParent()
    this.root.traverse((m) => {
      if (m.isInstancedMesh) m.dispose()
      // The cast and the skiffs share their geometry and materials with other scenes.
    })
  }
}
