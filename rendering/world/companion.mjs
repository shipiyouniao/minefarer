import * as T from 'three'
import { terrainHeight } from '../valley.mjs'
import { clamp } from '../geometry.mjs'

import { walkingActor } from '../cast.mjs'

/** Keep the same scale and camera-relative gaze as the traveler. */
function guide(scene) {
  if (!scene.guide) {
    scene.guide = walkingActor('lumi')
    scene.scene.add(scene.guide.root)
  }
  return scene.guide
}

/** Mark a physically reachable escape square. Only the player's own input can move the player. */
export function lead(scene, now) {
  const path = scene.view.world?.guidePath
  const cue = scene.dramaticCue
  const tilt = (clamp((scene.pitch - 8) * 0.54, 0, 29) * Math.PI) / 180
  if (
    cue &&
    !scene.motion &&
    (cue.cast === 'lumi' || cue.cast === 'player') &&
    !scene.view.world?.hunt &&
    ['awakening', 'trail', 'approach', 'north-road'].includes(scene.view.world.region)
  ) {
    const g = guide(scene)
    const player = scene.view.player
    const target = [1, -1, scene.view.width, -scene.view.width]
      .map((n) => scene.view.tiles[player + n])
      .find((t) => t?.kind === 'open' && !t.icon && !t.number)
    if (target) {
      g.root.visible = true
      g.root.position.set(target.x, terrainHeight(target), target.z)
      const hero = scene.hero
      g.root.rotation.y = Math.atan2(hero.position.x - target.x, hero.position.z - target.z)
      // Open their shoulders toward the camera so both profiles remain legible at one tile apart.
      const facing = g.root.rotation.y
      const turn = Math.sin(scene.yaw - facing) * 0.74
      g.root.rotation.y += turn
      hero.rotation.y = facing + Math.PI - turn
      g.root.position.x -= Math.sin(facing) * 0.18
      g.root.position.z -= Math.cos(facing) * 0.18
      g.pose(now, 0, false, tilt, scene.reduced, false, cue)
      g.path = null
      return
    }
  }
  if (!path?.length) {
    if (scene.guide) scene.guide.root.visible = false
    return
  }
  const g = guide(scene)
  if (g.path !== path) {
    g.start = now
    g.path = path
  }
  g.root.visible = true
  const p = scene.reduced ? path.length - 1 : clamp(1 + (now - g.start) / 225, 0, path.length - 1)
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
  g.pose(now, walk ? Math.sin(p * Math.PI * 2) : 0, walk, tilt, scene.reduced)
  if (!walk) g.limbs[1].arm.rotation.x = -0.93
}
