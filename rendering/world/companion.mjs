import * as T from 'three'
import { terrainHeight } from '../valley.mjs'
import { clamp } from '../geometry.mjs'

/** A small jointed guide, shared by the flight from the clearing and the conversation cast. */
export function companion(coat = '#257964') {
  const root = new T.Group(),
    body = new T.Group(),
    head = new T.Group()
  root.add(body)
  body.add(head)
  const sphere = new T.SphereGeometry(0.5, 12, 9),
    point = new T.ConeGeometry(0.5, 1, 12)
  const paint = new Map()
  const put = (parent, color, x, y, z, w, h, d, shape = sphere) => {
    if (!paint.has(color)) paint.set(color, new T.MeshStandardMaterial({ color, roughness: 0.7 }))
    const m = new T.Mesh(shape, paint.get(color))
    parent.add(m)
    m.scale.set(w, h, d)
    m.position.set(x, y, z)
    return m
  }
  const leather = '#84402a',
    gold = '#ffc850',
    skin = '#ffda9b'
  put(body, coat, 0, 0.48, 0, 0.58, 0.61, 0.5, point)
  put(body, leather, 0, 0.337, 0, 0.49, 0.104, 0.458)
  put(body, gold, 0, 0.432, 0.22, 0.095, 0.137, 0.084)
  head.position.y = 0.814
  put(head, coat, 0, 0, -0.029, 0.718, 0.723, 0.74)
  put(head, coat, 0, 0.291, -0.168, 0.674, 0.437, 0.63, point).rotation.x = -0.64
  put(head, skin, 0, -0.032, 0.142, 0.59, 0.546, 0.515)
  put(head, gold, 0.211, 0.247, 0.168, 0.112, 0.18, 0.08).rotation.z = -0.62
  const limbs = []
  for (const side of [-1, 1]) {
    put(head, '#312139', side * 0.1, -0.02, 0.386, 0.055, 0.11, 0.05)
    put(head, '#fff9de', side * 0.1, -0.004, 0.407, 0.016, 0.026, 0.012)
    const arm = new T.Group()
    body.add(arm)
    arm.position.set(side * 0.223, 0.574, 0)
    put(arm, coat, 0, -0.112, 0, 0.154, 0.293, 0.15)
    put(arm, skin, 0, -0.246, 0, 0.142, 0.143, 0.135)
    const foot = put(body, leather, side * 0.121, 0.098, 0, 0.178, 0.193, 0.275)
    limbs.push({ arm, side, foot })
  }
  const pose = (time, walk, point) => {
    const speed = walk ? Math.sin(time * 0.021) : 0
    body.position.y = walk ? 0.09 * Math.abs(speed) : 0.014 * Math.sin(time * 0.003)
    head.rotation.x = walk ? 0.12 : -0.045 + 0.034 * Math.sin(time * 0.004)
    head.rotation.y = walk ? 0 : 0.26 * Math.sin(time * 0.003)
    for (const { side, foot, arm } of limbs) {
      foot.position.z = 0.14 * speed * side
      foot.position.y = 0.098 + 0.081 * Math.max(0, speed * side)
      arm.rotation.z = side * (point && side === 1 ? 0.69 : 0.196)
      arm.rotation.x =
        point && side === 1 ? -2.04 + 0.39 * Math.cos(time * 0.012) : speed * side * 0.84
    }
  }
  return { root, pose, head, limbs }
}

/** Mark a physically reachable escape square. Only the player's own input can move the player. */
export function lead(scene, now) {
  const path = scene.view.world?.guidePath
  const cue = scene.dramaticCue
  if (
    cue &&
    !scene.motion &&
    !scene.reduced &&
    !scene.view.world?.hunt &&
    ['awakening', 'trail', 'approach', 'north-road'].includes(scene.view.world.region)
  ) {
    if (!scene.guide) {
      scene.guide = companion()
      scene.scene.add(scene.guide.root)
    }
    const g = scene.guide
    const player = scene.view.player
    const target = [1, -1, scene.view.width, -scene.view.width]
      .map((n) => scene.view.tiles[player + n])
      .find((t) => t?.kind === 'open' && !t.icon && !t.number)
    if (target) {
      const u = clamp((now - cue.start) / 650, 0, 1)
      const wave = cue.cast === 'lumi' && u < 1
      g.root.visible = true
      g.root.position.set(target.x, terrainHeight(target), target.z)
      const hero = scene.hero
      g.root.rotation.y = Math.atan2(hero.position.x - target.x, hero.position.z - target.z)
      hero.rotation.y = g.root.rotation.y + Math.PI
      g.pose(now, false, wave)
      g.head.rotation.x = wave ? 0.25 * Math.sin(u * 7) : 0
      g.path = null
      return
    }
  }
  if (!path?.length) {
    if (scene.guide) scene.guide.root.visible = false
    return
  }
  if (!scene.guide) {
    scene.guide = companion()
    scene.scene.add(scene.guide.root)
  }
  const g = scene.guide
  if (g.path !== path) {
    g.start = now
    g.path = path
  }
  g.root.visible = true
  const p = scene.reduced ? path.length - 1 : clamp((now - g.start) / 225, 0, path.length - 1)
  const a = scene.view.tiles[path[Math.floor(p)]],
    b = scene.view.tiles[path[Math.ceil(p)]]
  const f = p % 1,
    walk = p < path.length - 1
  g.root.position.lerpVectors(
    new T.Vector3(a.x, terrainHeight(a), a.z),
    new T.Vector3(b.x, terrainHeight(b), b.z),
    f,
  )
  if (walk) g.root.rotation.y = Math.atan2(b.x - a.x, b.z - a.z)
  else g.root.rotation.y = Math.atan2(scene.hero.position.x - a.x, scene.hero.position.z - a.z)
  g.pose(scene.reduced ? 0 : now, walk, !walk)
}
