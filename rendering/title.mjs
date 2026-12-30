import { Journey } from './world/journey.mjs'
import * as T from 'three'

// Same streamed town, traveler, lighting, roofs and water as the playable world.
class Title extends Journey {
  paintClues() {}
  animate(now, dt) {
    super.animate(now, dt)
    const t = this.reduced ? 0 : now * 0.00016
    const narrow = this.w < this.h * 0.94
    const at = this.view.tiles[this.view.player]
    this.follow = false
    this.hero.rotation.y = -0.45
    this.pitch = narrow ? 23 : 21
    this.offset = narrow ? -0.35 : -0.65
    this.yaw = -0.14 + Math.sin(t) * 0.062
    this.focus.set(
      at.x - (narrow ? 0 : Math.min(2.7, (1.14 * this.w) / this.h)),
      narrow ? -0.46 : 1.02,
      at.z + 0.25,
    )
    this.motes.position.y = 0.34 * Math.sin(t * 3)
    this.motes.rotation.y = t * 0.35
  }
}

export function openTitle(canvas, frame, settings) {
  const scene = new Title(canvas, document.createElement('canvas'), frame, () =>
    canvas.classList.add('ready'),
  )
  scene.renderBudget = 1800000
  scene.resize()
  scene.draw(frame)
  scene.hero.scale.setScalar(1.24)
  scene.scene.fog = new T.FogExp2('#ffc690', 0.042)
  scene.scene.background = new T.Color('#ffd398')
  scene.sun.color.set('#ffd287')
  scene.sun.intensity = 2.6
  scene.scene.add(new T.DirectionalLight('#a9ccfc', 0.85))
  const points = []
  for (let n = 0; n < 114; n++)
    points.push(Math.sin(n * 53.4) * 9, 0.45 + ((n * 1.37) % 5), Math.cos(n * 17.1) * 9)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  const motes = (scene.motes = new T.Points(
    geo,
    new T.PointsMaterial({ size: 0.034, color: '#ffeb93', transparent: true, opacity: 0.87 }),
  ))
  const p = scene.hero.position
  motes.position.set(p.x, 0, p.z)
  scene.scene.add(motes)
  scene.fps = settings.fps
  return {
    configure(s) {
      scene.fps = s.fps
      scene.nextDraw = 0
      scene.dirty = true
    },
    dispose() {
      geo.dispose()
      motes.material.dispose()
      scene.dispose()
    },
  }
}
