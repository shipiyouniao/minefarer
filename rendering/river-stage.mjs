import { reedhavenSet } from './reedhaven.mjs'
import * as T from 'three'
import { walkingActor } from './cast.mjs'
import { traveler } from './traveler.mjs'
import { vesselModel } from './vessels.mjs'

const wood = '#965735',
  rim = '#553346',
  honey = '#efaa56',
  gold = '#ffd262',
  sea = '#197e90'

/** A twelve-paddle drum fits entirely in the opening in the center of each floor. */
function paddle(batch, parent, parts, x, y, z) {
  const { block, timber } = parts
  const wheel = new T.Group()
  parent.add(wheel)
  wheel.position.set(x, y, z)
  const b = batch(wheel)
  for (let j = 0; j < 12; j++) {
    const a = (j * Math.PI) / 6,
      c = Math.cos(a),
      s = Math.sin(a)
    b.add(block, j % 2 ? honey : wood, c * 2, 0, s * 2, 0.51, 0.46, 0.97, -a)
    b.add(block, rim, c * 1.71, 0, s * 1.71, 0.34, 0.27, 0.97, -a)
    b.add(timber, gold, c * 1.71, 0.19, s * 1.71, 0.14, 0.14, 0.14)
    if (j % 2 === 0) b.add(block, wood, c, 0, s, 1.86, 0.21, 0.21, -a)
  }
  b.add(timber, rim, 0, 0, 0, 1.26, 0.65, 1.26)
  b.add(timber, honey, 0, 0.34, 0, 0.97, 0.15, 0.97)
  b.add(timber, sea, 0, 0.455, 0, 0.72, 0.21, 0.72)
  b.finish()
  return wheel
}

/** Reuse the existing WebGL context for close-ups. No map state, props or camera are moved. */
export class RiverStage {
  constructor(batch, parts) {
    this.batch = batch
    this.parts = parts
    this.people = new Map()
    this.scene = new T.Scene()
    this.scene.background = new T.Color('#99dbe3')
    this.scene.fog = new T.Fog('#99dbe3', 8, 19)
    this.camera = new T.PerspectiveCamera(35, 1, 0.08, 60)
    const sun = new T.DirectionalLight('#ffe4bd', 2.05)
    sun.position.set(-4, 8, 4)
    this.scene.add(new T.HemisphereLight('#fffbef', '#d2c6c2', 1.85), sun)
  }
  setup(view, scene) {
    if (this.id === view.id) return
    this.drum?.removeFromParent()
    this.drum?.traverse((o) => {
      if (o.isInstancedMesh) o.dispose()
    })
    this.id = view.id
    this.drum = new T.Group()
    scene.add(this.drum)
    const { block, timber, diamond, glass } = this.parts
    const b = this.batch(this.drum)
    if (view.river === 'mill') {
      const x = (view.width - 1) / 2,
        z = (view.height - 1) / 2 - 0.4
      this.rotor = paddle(this.batch, this.drum, this.parts, x, 0.21, z)
      for (const d of [-1, 1]) {
        b.add(block, rim, x + 2.66 * d, 0.1, z, 0.28, 0.72, 6)
        for (const end of [-1, 1]) {
          const px = x + 2.66 * d,
            pz = z + end * 2.58
          b.add(timber, wood, px, 0.43, pz, 0.41, 1.45, 0.41)
          b.add(block, gold, px, 1.24, pz, 0.35, 0.39, 0.35, 0, 0, 0, glass)
          b.add(block, rim, px, 1.49, pz, 0.45, 0.12, 0.45)
        }
      }
    } else {
      this.rotor = null
      this.tower(b, -1.88, -0.85, 0.82, false)
      for (const x of [3, 6, 9]) b.add(diamond, gold, x, 0.24, -0.84, 0.33, 0.55, 0.33)
    }
    b.finish()
  }
  tower(b, x, z, s, lit = true) {
    const { timber, leaf, block, glass } = this.parts
    const add = (y, w, h, c, shape = timber, m) =>
      b.add(shape, c, x, y * s, z, w * s, h * s, w * s, 0, 0, 0, m)
    add(0.13, 2.94, 1.16, rim)
    for (let i = 0; i < 6; i++)
      add(0.94 + i * 0.7, 2.01 - 0.12 * i, 0.76, i % 2 ? '#fff4ca' : '#be4933')
    add(4.92, 2.05, 0.34, rim)
    add(5.47, 1.18, 0.9, lit ? '#ffd466' : '#244659', timber, glass)
    for (const d of [-1, 1])
      b.add(block, rim, x + s * d * 0.56, 5.47 * s, z + 0.32 * s, 0.1 * s, s, 0.11 * s)
    add(6.34, 2.07, 1.15, '#294165', leaf)
    add(6.96, 0.21, 0.54, gold)
  }
  cast(id, x, z) {
    let a = this.people.get(id)
    if (!a) {
      const costume = {
        sander: ['boatshop', '#147773'],
        boatshop: ['boatshop', '#284875'],
        mel: ['mel', '#ab3f4d'],
        leda: ['watch', '#37416d'],
        nia: ['nia'],
        toma: ['toma'],
        post: ['post', '#9c3746'],
        fisher: ['fisher', '#21697a'],
      }
      const [role, coat] = costume[id] ?? []
      if (id === 'player') {
        const player = traveler()
        a = { root: player.hero, pose: player.pose, role: id }
      } else a = { ...walkingActor(role, coat), role }
      this.people.set(id, a)
      this.scene.add(a.root)
    }
    a.root.visible = true
    a.root.position.set(x, 0, z)
    return a
  }
  build(id) {
    this.clearSet()
    this.set = new T.Group()
    this.scene.add(this.set)
    this.paddles = this.boat = this.boots = this.seven = this.chain = null
    if (!id.startsWith('wheel-') && !id.startsWith('sail-')) {
      this.morning = reedhavenSet(this, id)
      return
    }
    this.scene.background.set('#99dbe3')
    this.scene.fog.color.set('#99dbe3')
    this.morning = null
    const group = () => {
      const g = new T.Group()
      this.set.add(g)
      return g
    }
    const mill = id.startsWith('wheel-'),
      road = id === 'sail-road'
    const { block, timber, sphere, leaf, diamond, glass } = this.parts
    const b = this.batch(this.set)
    b.add(block, road ? '#a7b16c' : sea, 0, -0.68, 0, 34, 0.59, 34)
    for (let j = -9; j < 10; j++) {
      b.add(block, j % 2 ? '#cb834f' : '#db9359', j * 0.43, -0.11, 0.28, 0.43, 0.22, 3.53)
      b.add(timber, rim, j * 0.43, 0.005, 1.72, 0.046, 0.02, 0.046)
      if (!road)
        b.add(
          block,
          j % 2 ? '#74d6cf' : '#48c1c9',
          j * 0.62,
          -0.36,
          -2.6 - ((j * 19) % 7) ** 2 / 4,
          0.42,
          0.03,
          0.09,
        )
    }
    for (const x of [-3.58, -2.06, 2.06, 3.58]) {
      b.add(timber, wood, x, 0.21, -1.25, 0.25, 1.35, 0.25)
      b.add(timber, rim, x, 0.75, -1.25, 0.27, 0.18, 0.27)
      b.add(block, '#ffe78f', x, 1, -1.25, 0.25, 0.38, 0.25, 0, 0, 0, glass)
      b.add(block, rim, x, 1.22, -1.25, 0.37, 0.11, 0.37)
    }
    for (let j = 0; j < 21; j++) {
      const x = (j - 10) * 1.2,
        z = -8 - 0.46 * (j % 4)
      b.add(leaf, j % 2 ? '#477477' : '#3f8177', x, 0.63, z, 4.4, 3.1 + (j % 4), 4)
    }
    if (mill) {
      this.paddles = paddle(this.batch, this.set, this.parts, -1.34, 1.41, -3.18)
      this.paddles.rotation.order = 'XYZ'
      this.paddles.rotation.x = Math.PI / 2
      this.chain = group()
      const c = this.batch(this.chain)
      for (let i = 0; i < 19; i++) {
        c.add(timber, i % 2 ? rim : '#435064', 0, 0.23 * i, 0, 0.23, 0.27, 0.23)
        c.add(block, '#a28769', 0, 0.23 * i, 0, 0.35, 0.09, 0.19, (i * Math.PI) / 2)
      }
      c.add(block, gold, 0, 0.28, 0, 0.56, 0.18, 0.49)
      c.finish()
      b.add(block, wood, 0, 3.37, -3, 6, 0.29, 0.36)
    } else if (!road) this.tower(b, -2.67, -5.34, 0.64, id === 'sail-release')
    if (id === 'wheel-flood' || id === 'sail-release' || road) {
      this.boat = vesselModel({ color: '#be6432' })
      this.boat.rotation.y = Math.PI / 2
      this.boat.scale.setScalar(2.26)
      this.set.add(this.boat)
      const boat = this.batch(this.boat)
      for (let i = -3; i <= 3; i++)
        boat.add(diamond, gold, -0.347, 0.225, i * 0.083, 0.059, 0.076, 0.059)
      boat.finish()
    }
    if (id === 'sail-release') {
      this.seven = group()
      const mark = this.batch(this.seven)
      mark.add(block, rim, 0, 0.009, 0.73, 0.56, 0.016, 0.048)
      mark.add(block, rim, 0.11, 0.009, 1.04, 0.048, 0.016, 0.74, -0.48)
      mark.finish()
      this.boots = group()
      const boots = this.batch(this.boots)
      for (let j = 0; j < 4; j++) {
        const x = (j - 1.5) * 0.4
        boots.add(block, '#a43636', x, 0.105, 0, 0.27, 0.2, 0.42)
        boots.add(timber, '#b54939', x, 0.284, -0.07, 0.265, 0.35, 0.265)
        boots.add(timber, gold, x, 0.458, -0.07, 0.294, 0.067, 0.294)
        boots.add(block, rim, x, 0.033, 0, 0.284, 0.052, 0.44)
      }
      boots.finish()
    }
    if (road) {
      for (let i = 0; i < 5; i++) {
        const x = 1.5 + i * 0.35,
          y = 0.6 + 0.18 * (i % 3),
          z = -0.24 - i * 0.19
        b.add(sphere, '#fffae6', x, 0.3, z, 0.51, 0.57, 0.67)
        b.add(timber, '#fff4df', x - 0.1, y / 2, z, 0.16, y, 0.16)
        b.add(sphere, '#fff7e5', x - 0.1, y, z, 0.32, 0.32, 0.32)
        b.add(block, '#e88032', x - 0.25, y - 0.02, z + 0.07, 0.21, 0.09, 0.17)
        b.add(sphere, rim, x - 0.18, y + 0.03, z + 0.13, 0.048, 0.048, 0.048)
      }
      for (let i = 0; i < 2; i++) b.add(block, wood, 2.3, 0.18 + i * 0.26, 0.11, 2.2, 0.17, 0.08)
    }
    b.finish()
  }
  render(s, now) {
    const cue = s.dramaticCue,
      id = cue?.scene
    if (
      ![
        'reed-arrival',
        'recollection-light',
        'ferry-lead',
        'wheel-entry',
        'wheel-shaft',
        'wheel-flood',
        'sail-rise',
        'sail-release',
        'sail-road',
      ].includes(id)
    )
      return false
    const key = cue.morning ?? id
    if (key !== this.script) {
      this.build(key)
      this.script = key
    }
    const line = Number(cue.line)
    const t = s.reduced ? 0 : now * 0.001
    const beat = s.reduced ? 1 : Math.min(1, Math.max(0, (now - cue.start) / 920))
    const u = beat * beat * (3 - 2 * beat)
    this.morning?.(line, u, t)
    if (this.paddles) this.paddles.rotation.y = t * (id === 'wheel-flood' ? 0.59 : 0.12)
    if (this.chain)
      this.chain.position.set(0.88, id === 'wheel-flood' ? (line ? 1.6 : 1.6 * u) : -0.31, -2.49)
    if (this.boat) {
      const sink = id === 'wheel-flood' ? (line < 2 ? 0 : line === 2 ? u : 1) : 0
      this.boat.position.set(2.29, -0.31 + Math.sin(t * 2) * 0.04 - 0.84 * sink, -2.11)
      this.boat.rotation.x = sink * 0.44
      if (id === 'sail-release' && line < 4) {
        this.boat.rotation.x = (line === 0 ? 1 : line === 1 ? 1 - u : 0) * -0.66
      }
    }
    if (this.boots) {
      this.seven.visible = line >= 12 && line < 15
      this.boots.visible = line >= 9 && line < 12
      this.boots.position.set(0, line === 9 ? (1 - u) * 0.43 : 0, 0.95)
    }
    for (const a of this.people.values()) a.root.visible = false
    const release = id === 'sail-release'
    const actors = this.morning
      ? [{ shipyard: 'toma', prototype: 'post', injured: 'fisher' }[key] || 'nia']
      : release
        ? line === 0
          ? ['nia', 'boatshop']
          : line < 4
            ? ['leda', 'boatshop']
            : line < 21
              ? ['mel', 'nia']
              : line === 21
                ? ['sander', 'nia']
                : line < 24
                  ? ['leda', 'mel']
                  : ['boatshop', 'nia']
        : id === 'sail-road'
          ? line >= 4
            ? ['nia', 'boatshop']
            : ['boatshop', 'nia']
          : id === 'wheel-flood' && line >= 3
            ? ['boatshop', 'nia']
            : ['nia', 'sander']
    const [near, far] = actors
    const player = this.cast('player', -0.94, this.morning ? -0.18 : 0.29)
    const partner = this.cast(
      near ?? 'boatshop',
      this.morning ? 0.94 : 0.8,
      this.morning ? -0.18 : 0.04,
    )
    const asleep = key === 'reed-arrival' && (line === 5 || line === 6)
    partner.root.rotation.z = asleep ? -0.24 * (line === 5 ? 1 : 1 - u) : 0
    partner.root.position.y = asleep ? -0.12 * (line === 5 ? 1 : 1 - u) : 0
    if (far) this.cast(far, -0.17, -0.83)
    for (const [name, a] of this.people) {
      if (!a.root.visible) continue
      const { x, z } = a.root.position
      const target =
        name === 'player'
          ? this.people.get(cue.cast)?.root.visible && cue.cast !== 'player'
            ? this.people.get(cue.cast).root.position
            : partner.root.position
          : player.root.position
      a.root.rotation.y = Math.atan2(target.x - x, target.z - z) * 0.72
      a.pose(now, 0, false, 0.15, s.reduced, false, {
        ...cue,
        cast: name === cue.cast ? a.role : cue.cast,
      })
    }
    const camera = this.camera
    camera.aspect = s.w / s.h
    camera.updateProjectionMatrix()
    const d = Math.max(7.6, 6.28 / camera.aspect)
    // A tall viewport pulls the camera back. Keep foreground faces out of the fog.
    this.scene.fog.near = d + 0.65
    this.scene.fog.far = d + 11.4
    const lookDown = this.seven?.visible
      ? 0.73
      : key === 'ferry-lead'
        ? 0.63
        : key === 'prototype'
          ? 0.55
          : 0.42
    const focus =
      id === 'wheel-flood' && line >= 1 && line <= 5
        ? 1.13
        : id === 'sail-road' && line >= 3
          ? 0.58
          : 0
    const x = focus * Math.min(1, camera.aspect * 0.83)
    camera.position.set(x + 0.39, d * lookDown, d * Math.sqrt(1 - lookDown * lookDown))
    camera.lookAt(x, camera.aspect < 1 ? -0.08 : 0.65, 0)
    s.renderer.render(this.scene, camera)
    s.ctx.clearRect(0, 0, s.w, s.h)
    s.labelHits.length = 0
    return true
  }
  clearSet() {
    if (!this.set) return
    this.set.removeFromParent()
    this.set.traverse((o) => {
      if (o.isInstancedMesh) o.dispose()
    })
  }
  dispose() {
    this.clearSet()
    this.drum?.removeFromParent()
    this.drum?.traverse((o) => {
      if (o.isInstancedMesh) o.dispose()
    })
    for (const p of this.people.values())
      p.root.traverse((o) => {
        if (o.isMesh) o.geometry.dispose()
      })
  }
}
