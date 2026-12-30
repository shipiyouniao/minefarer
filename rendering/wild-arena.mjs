import { miniature } from './world/wildlife.mjs'
import { clamp } from './geometry.mjs'

/** Reuse the actual local animal and the guardian board's actors, camera and danger stripes. */
export class WildArena {
  constructor(scene, state) {
    this.scene = scene
    this.model = miniature({ beast: state.kind, home: state.actor })
    scene.scene.add(this.model.root)
    scene.equip(state.gear)
    scene.hero.scale.multiplyScalar(0.76)
  }
  draw(state, last) {
    const s = this.scene,
      t = s.view.tiles[state.actor]
    this.state = state
    this.model.root.position.set(t.x, 0.06, t.z)
    if (
      last &&
      (state.turn !== last.turn || state.health !== last.health || state.life !== last.life)
    ) {
      this.start = performance.now()
      this.volley = last.turn !== state.turn
      this.hurt = last.life > state.life
      this.fx = !s.reduced
    }
  }
  pick(ray) {
    const hit = ray.intersectObject(this.model.body, true)[0]
    if (hit) return { index: this.state.actor, distance: hit.distance }
  }
  animate(now) {
    const { root, body, pulse, wings } = this.model
    const { hero } = this.scene
    const dx = hero.position.x - root.position.x,
      dz = hero.position.z - root.position.z
    const u = this.fx ? clamp((now - this.start) / 430, 0, 1) : 1
    const jump = Math.sin(Math.PI * u)
    root.rotation.y = Math.atan2(dx, dz)
    if (!this.scene.motion) hero.rotation.y = Math.atan2(-dx, -dz)
    body.position.z = jump * (this.volley ? 0.43 : -0.25)
    body.position.y = jump * 0.21
    body.rotation.x = jump * (this.volley ? 0.35 : -0.35)
    body.scale.setScalar(this.state.health ? 1 : 1 - u)
    pulse.visible = !!this.state.health
    pulse.material.color.set(this.state.exposed ? '#6afde4' : '#ff7937')
    pulse.scale.setScalar(0.9 + jump * 0.55)
    for (const [i, wing] of wings.entries()) wing.rotation.z = (i ? 1 : -1) * jump * 0.6
    if (u === 1 && this.fx) {
      this.fx = false
      this.scene.renderer.shadowMap.needsUpdate = true
    }
  }
  clues(now) {
    if (!this.fx) return
    const { ctx, view } = this.scene,
      u = clamp((now - this.start) / 430, 0, 1)
    const cells = this.volley ? this.state.flash : [this.hurt ? view.player : this.state.actor]
    ctx.save()
    ctx.globalAlpha = 1 - u
    ctx.lineWidth = 4
    ctx.strokeStyle = this.volley || this.hurt ? '#fe4837' : '#fff0a2'
    for (const i of cells) {
      const { x, z } = view.tiles[i]
      const p = this.scene.screen(x, 0.44 + u * 0.28, z)
      const r = (this.scene.h / this.scene.distance()) * (0.27 + u * 0.45)
      ctx.beginPath()
      ctx.ellipse(p.x, p.y, r, r * 0.72, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.restore()
  }
}
