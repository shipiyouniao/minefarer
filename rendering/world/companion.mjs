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

/** Lumi appears only when the two characters are talking. */
export function lead(scene, now) {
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
      return
    }
  }
  if (scene.guide) scene.guide.root.visible = false
}
