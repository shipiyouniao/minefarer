import { nextFrameTime } from './frame-time.mjs'
import { Arena, turnDuration } from './arena.mjs'
import { RiverStage } from './river-stage.mjs'
import { MillReach } from './mill-reach.mjs'
import { Fleet } from './vessels.mjs'
import * as T from 'three'
import { props } from './landmarks.mjs'
import { traveler } from './traveler.mjs'
import { bevel } from './bevel.mjs'
import { clamp, directionAngle, markGlyph } from './geometry.mjs'

const rad = Math.PI / 180
const boardPlane = new T.Plane(new T.Vector3(0, 1, 0), -0.06)
const day = new T.Color('#9cdad9')
const mat = new T.MeshStandardMaterial({ roughness: 0.84, flatShading: true })
const glass = new T.MeshBasicMaterial()
const cube = new T.BoxGeometry(),
  block = bevel(1, 0.095)
const slab = bevel(0.25, 0.068)
const rock = new T.DodecahedronGeometry(0.56, 0),
  leaf = new T.ConeGeometry(0.5, 1, 8)
const timber = new T.CylinderGeometry(0.5, 0.52, 1, 10)
const sphere = new T.SphereGeometry(0.5, 20, 14)
const diamond = new T.OctahedronGeometry(0.5)
const rim = new T.TorusGeometry(0.42, 0.058, 8, 40).rotateX(-Math.PI / 2)
const ring = new T.TorusGeometry(0.42, 0.023, 5, 40).rotateX(-Math.PI / 2)
const dot = new T.Object3D(),
  color = new T.Color()

const landmark = props({ cube, block, leaf, timber, diamond, sphere, glass, rock })

/** Instances share one geometry and material per shape, including the shoreline details. */
function batch(parent) {
  const groups = new Map()
  let owner = null,
    tile = null
  return {
    bind(i) {
      tile = i
    },
    pickAs(tileIndex) {
      owner = tileIndex
    },
    add(shape, tint, x, y, z, w, h, d, ay = 0, ax = 0, az = 0, material = mat) {
      dot.position.set(x, y, z)
      dot.scale.set(w, h, d)
      dot.rotation.set(ax, ay, az, 'YXZ')
      dot.updateMatrix()
      const id = shape.uuid + material.uuid
      let set = groups.get(id)
      if (!set) {
        set = { shape, material, items: [] }
        groups.set(id, set)
      }
      set.items.push([dot.matrix.clone(), tint, owner, tile])
    },
    finish() {
      for (const { shape, material, items } of groups.values()) {
        const mesh = new T.InstancedMesh(shape, material, items.length)
        if (items.some((item) => item[2] != null))
          mesh.userData.owners = items.map((item) => item[2])
        if (items.some((item) => item[3] != null))
          mesh.userData.tileIds = items.map((item) => item[3])
        mesh.castShadow = material !== glass
        mesh.receiveShadow = mesh.castShadow
        items.forEach(([m, c], i) => {
          mesh.setMatrixAt(i, m)
          mesh.setColorAt(i, color.set(c))
        })
        parent.add(mesh)
      }
    },
  }
}
function clear(group) {
  for (const child of group.children) if (child.isInstancedMesh) child.dispose()
  group.clear()
}
function randomizer(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

/** Sculpted riverbanks, erosion, luminous shore flowers and clusters of pines surround the board. */
function landscape(parent, view) {
  clear(parent)
  const { width: w, height: h } = view
  const rng = randomizer(91545 + w)
  const b = batch(parent),
    add = b.add
  const choice = (colors) => colors[Math.floor(rng() * colors.length)]
  const stone = ['#514e60', '#696378', '#626675', '#8a8693', '#8a7480']
  function pine(x, z, y, s) {
    const colors =
      rng() < 0.48
        ? ['#18444b', '#215c60', '#33817a', '#64a389']
        : ['#164056', '#265872', '#337688', '#579f9b']
    add(timber, '#644532', x, y + s * 0.26, z, 0.12 * s, 0.72 * s, 0.12 * s)
    for (let j = 0; j < 4; j++) {
      const r = (0.69 - 0.116 * j) * s
      add(leaf, colors[j], x, y + s * (0.45 + 0.176 * j), z, r, s * (0.6 - 0.051 * j), r, rng() * 3)
    }
  }
  function tuft(x, y, z, s) {
    for (let j = -1; j <= 1; j++)
      add(
        leaf,
        choice(['#99c37a', '#e0cf77', '#7cab80', '#b0cc6c']),
        x + 0.065 * j,
        y + 0.12 * s,
        z + rng() * 0.08,
        0.075 * s,
        (0.19 + rng() * 0.22) * s,
        0.07 * s,
        rng(),
        0.3 * rng(),
        -0.3 * j,
      )
    if (rng() < 0.35)
      add(
        rock,
        choice(['#ffc758', '#fff5cd', '#eb987e']),
        x,
        y + 0.32 * s,
        z,
        0.09,
        0.085,
        0.09,
        0,
        0,
        0,
        glass,
      )
  }
  for (let z = -8; z < h + 8; z++)
    for (let x = -8; x < w + 8; x++) {
      const outside = Math.max(-x, -z, x - w + 1, z - h + 1)
      if (outside < (view.dungeon ? 1 : 0)) continue
      if (view.dungeon && outside === 2 && rng() < 0.3) continue
      if (view.mill && ((x === -1 && z >= 9 && z <= 13) || (z === h && x >= 25 && x <= 30)))
        continue
      if (view.mill && outside === 1) {
        if (rng() < 0.3) add(rock, choice(stone), x, -0.41, z, 0.6, 0.53, 0.66, rng() * 3)
        continue
      }
      if (view.dungeon && outside === 1) {
        add(rock, choice(stone), x, -0.49, z, 1.06, 0.95, 1.01, rng() * 4)
        if (rng() < 0.28) tuft(x, -0.15, z, 0.6)
        continue
      }
      const riverMouth =
        (x >= 0 && x < w && view.tiles[(z < 0 ? 1 : h - 2) * w + x].kind === 'water') ||
        (z >= 0 && z < h && view.tiles[z * w + (x < 0 ? 1 : w - 2)].kind === 'water')
      if (riverMouth) {
        if (rng() < 0.11) add(rock, choice(stone), x, -0.4, z, 0.6, 0.55, 0.54, rng() * 4)
        continue
      }
      if (outside > 1 && rng() < 0.06) continue
      const high =
        outside === 0 ? -0.1 + rng() * 0.16 : rng() * 0.24 + Math.min(1.2, outside * 0.085)
      const size = outside === 0 ? 1.11 : 1.52
      add(rock, choice(stone), x, high - 0.57, z, size, 1.34, size, rng() * 4)
      add(
        rock,
        choice(['#98ad69', '#6c985c', '#8aad6b', '#76a180']),
        x,
        high - 0.14,
        z,
        size * 0.96,
        0.58,
        size * 0.98,
        rng() * 5,
      )
      if (outside === 0) {
        for (let j = 0; j < 2; j++)
          tuft(x + rng() * 0.55 - 0.27, high + 0.09, z + rng() * 0.5 - 0.25, 0.75)
        if (rng() < 0.37) add(rock, choice(stone), x, high + 0.11, z, 0.55, 0.42, 0.5, rng() * 4)
      } else if (rng() < 0.53)
        pine(
          x + rng() * 0.5 - 0.25,
          z + rng() * 0.5 - 0.25,
          high - 0.04,
          0.59 + rng() * Math.min(2.7, outside * 0.41),
        )
      else if (outside === 1) tuft(x, high + 0.15, z, 1.2)
    }
  for (const t of view.tiles) {
    if (t.kind === 'water' || t.kind === 'bridge' || t.kind === 'rock') continue
    const { x, z } = t
    const ledge = t.rise ?? 0
    add(cube, '#70564a', x, -0.43 + ledge * 0.5, z, 1, 0.84 + ledge, 1)
    add(cube, '#907053', x, -0.13 + ledge, z, 1, 0.105, 1)
    if (view.mill && ledge > 0) {
      for (const d of [-w, -1, 1, w]) {
        const n = view.tiles[t.i + d]
        if (!n || n.kind === 'water' || n.kind === 'bridge' || n.rise >= ledge) continue
        const dx = Math.abs(d) === 1 ? Math.sign(d) : 0,
          dz = Math.abs(d) === 1 ? 0 : Math.sign(d)
        for (let j = 0; j < 2; j++)
          add(
            block,
            j ? '#ffcf83' : '#955338',
            x + dx * (0.49 + j * 0.07),
            ledge - 0.06 - j * 0.11,
            z + dz * (0.49 + j * 0.07),
            dx ? 0.15 : 0.94,
            0.14,
            dz ? 0.15 : 0.94,
          )
      }
    }
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      if (!['water', 'bridge'].includes(view.tiles[t.i + dx + dz * w]?.kind)) continue
      for (let j = 0; j < 3; j++) {
        const a = (j - 1) * 0.32
        add(
          rock,
          choice(['#846c58', '#645867', '#716161', '#876956']),
          x + 0.51 * dx + a * dz,
          -0.24,
          z + 0.51 * dz + a * dx,
          0.38,
          0.3 + rng() * 0.14,
          0.4,
          rng() * 4,
        )
        if (rng() < 0.21) tuft(x + 0.5 * dx + a * dz, -0.1, z + 0.5 * dz + a * dx, 0.72)
        add(
          cube,
          '#a6ece0',
          x + (0.69 + rng() * 0.07) * dx + a * dz,
          -0.294,
          z + (0.69 + rng() * 0.07) * dz + a * dx,
          dx ? 0.025 : 0.17,
          0.009,
          dx ? 0.17 : 0.025,
          rng() * 0.2,
          0,
          0,
          glass,
        )
      }
    }
  }
  // Patches of lilies stay close to the banks so the shipping lanes remain open.
  for (const t of view.tiles.filter((t) => t.kind === 'water' || t.kind === 'bridge')) {
    if (rng() > 0.105) continue
    for (let j = 0; j < 3; j++) {
      let r = 0.12 + rng() * 0.2
      const x = t.x + rng() * 0.6 - 0.3,
        z = t.z + rng() * 0.6 - 0.3
      add(timber, '#5da886', x, -0.287, z, r, 0.024, r, rng())
      if (j === 1) add(diamond, '#ffd1c9', x, -0.217, z, r * 0.42, 0.14, r * 0.42, 0, 0, 0, glass)
    }
  }
  b.finish()
}

function createWater() {
  const material = new T.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec3 world;
 #include <common>
 #include <fog_pars_vertex>
 void main(){
   world=(modelMatrix*vec4(position,1.)).xyz;
   gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
 }`,
    fragmentShader: `uniform float uTime;
 varying vec3 world;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){
   vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
   return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
 }
 void main(){
   vec2 p=world.xz;float t=uTime*.32;
   float a=noise(p*.91+vec2(t,-t*.4));
   float n=noise(p*vec2(1.7,4.5)+vec2(t*.6,t)+a);
   float r=noise(p*vec2(3.,16.)+vec2(a,-t*2.));
   vec3 water=mix(vec3(.025,.29,.40),vec3(.069,.545,.55),a*.8+n*.28);
   water+=vec3(.4,.42,.36)*smoothstep(.69,.84,r)*smoothstep(.28,.71,n);
   water+=vec3(.055,.05,.04)*smoothstep(.75,.78,sin(n*18.+a*3.));
   gl_FragColor=vec4(water,1.);
   #include <colorspace_fragment>
 }`,
  })
  const plane = new T.Mesh(new T.PlaneGeometry(130, 130), material)
  // Draw water after solid geometry so early depth rejection skips the expensive ripples on land.
  plane.renderOrder = 2
  plane.rotation.x = -Math.PI / 2
  plane.position.y = -0.315
  return plane
}

function terrainHeight(t) {
  if (t.kind === 'water' && t.cue && t.rise !== undefined) return t.rise + 0.06
  if (t.kind === 'rock' || t.kind === 'water') return -0.315
  if (t.kind === 'bridge') return (t.rise ?? 0) + 0.12
  return (t.rise ?? 0) + (t.kind === 'open' ? 0.06 : 0.345)
}
const numberInk = [
  '',
  '#245799',
  '#14614c',
  '#b43c2a',
  '#5f3488',
  '#8f312e',
  '#086377',
  '#292d46',
  '#534e50',
]

/** The physical stones use different silhouettes even with color removed. */
function tileGeometry(b, t, y) {
  const { x, z } = t,
    add = b.add
  if (t.kind === 'bridge') {
    const v = t.bridge.vertical,
      deck = t.rise ?? 0
    for (let sign of [-1, 1]) {
      add(
        cube,
        '#72402a',
        x + (v ? 0.32 * sign : 0),
        deck - 0.028,
        z + (v ? 0 : 0.32 * sign),
        v ? 0.1 : 1,
        0.16,
        v ? 1 : 0.1,
      )
      add(
        timber,
        '#643c27',
        x + (v ? 0.405 * sign : 0.35),
        deck + 0.035,
        z + (v ? 0.35 : 0.405 * sign),
        0.083,
        0.35,
        0.083,
      )
    }
    for (let j = -2; j <= 2; j++) {
      add(
        block,
        j % 2 ? '#c58d50' : '#e2a956',
        x + (v ? 0 : j * 0.2),
        deck + 0.066,
        z + (v ? j * 0.2 : 0),
        v ? 0.88 : 0.186,
        0.107,
        v ? 0.186 : 0.88,
      )
      if (j % 2)
        for (const d of [-0.328, 0.328])
          add(
            timber,
            '#653923',
            x + (v ? d : j * 0.2),
            deck + 0.125,
            z + (v ? j * 0.2 : d),
            0.044,
            0.021,
            0.044,
          )
    }
    landmark(b, t, y)
    return
  }
  const raised = t.kind !== 'open',
    front = t.frontier,
    flag = t.kind === 'flag'
  if (raised) {
    add(slab, flag ? '#6e3739' : front ? '#275d80' : '#243d56', x, y - 0.18, z, 0.968, 1.39, 0.968)
    add(
      slab,
      flag ? '#895651' : (t.tint ?? (front ? '#4985a4' : '#385976')),
      x,
      y - 0.066,
      z,
      0.953,
      0.52,
      0.953,
    )
    const chip = front ? '#97faff' : '#61819b'
    if (!flag && !t.icon && !t.mark) {
      add(cube, chip, x, y + 0.006, z, 0.121, 0.008, 0.121, 0.785, 0, 0, front ? glass : mat)
      add(cube, front ? '#33759a' : '#36546d', x, y + 0.015, z, 0.069, 0.01, 0.069, 0.785)
    }
    if (front)
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) {
          add(
            cube,
            chip,
            x + sx * 0.31,
            y + 0.007,
            z + sz * 0.399,
            0.19,
            0.008,
            0.023,
            0,
            0,
            0,
            glass,
          )
          add(
            cube,
            chip,
            x + sx * 0.399,
            y + 0.007,
            z + sz * 0.31,
            0.023,
            0.008,
            0.19,
            0,
            0,
            0,
            glass,
          )
        }
  } else {
    add(
      slab,
      t.tint ?? ['#eed9aa', '#f0dfbb', '#eddcb9', '#ead6ab'][(x + z * 3) % 4],
      x,
      y - 0.106,
      z,
      0.981,
      0.84,
      0.981,
    )
  }
  // Raycast the rendered parts themselves, including the gaps in the gate.
  b.pickAs(t.i)
  if (t.mark === 'triggered') {
    add(sphere, '#c92b1f', x, y + 0.175, z, 0.36, 0.36, 0.36)
    for (let a = 0; a < Math.PI; a += Math.PI / 4)
      add(cube, '#87241e', x, y + 0.175, z, 0.49, 0.054, 0.054, a)
  } else if (flag) {
    add(timber, '#573121', x - 0.1, y + 0.368, z, 0.05, 0.75, 0.05)
    add(sphere, '#fed663', x - 0.1, y + 0.76, z, 0.098, 0.098, 0.098)
    add(
      cube,
      t.mark === 'mine' ? '#f59127' : '#ef4437',
      x + 0.082,
      y + 0.559,
      z,
      0.34,
      0.267,
      0.055,
      0,
      0,
      -0.12,
    )
    add(cube, '#ffce67', x + 0.264, y + 0.529, z, 0.067, 0.267, 0.055, 0, 0, -0.12)
  }
  if (t.loose >= 0) {
    for (let i = -1; i <= 1; i++)
      add(block, '#d39147', x + 0.14 * i, y + 0.074, z, 0.133, 0.104, 0.57)
    add(cube, '#705329', x, y + 0.134, z, 0.44, 0.024, 0.079)
  }
  if (t.icon === 'sealed-chest') {
    add(block, '#322443', x, y + 0.198, z, 0.69, 0.38, 0.49)
    add(block, '#635591', x, y + 0.438, z, 0.7, 0.18, 0.5)
    for (const side of [-1, 1]) {
      add(block, '#d9a858', x + side * 0.237, y + 0.28, z, 0.071, 0.53, 0.518)
      add(block, '#9f80cf', x, y + 0.27, z + side * 0.252, 0.345, 0.3, 0.026, 0, 0, 0.785)
      add(block, '#312448', x, y + 0.27, z + side * 0.272, 0.26, 0.26, 0.032, 0, 0, 0.785)
      add(diamond, '#ffdf89', x, y + 0.29, z + side * 0.299, 0.159, 0.24, 0.056, 0, 0, 0, glass)
    }
    add(block, '#ba753d', x, y + 0.365, z, 0.721, 0.036, 0.542)
    add(block, '#ffe7aa', x, y + 0.541, z, 0.135, 0.015, 0.493, 0.23)
    for (const k of [-1, 0, 1])
      add(diamond, '#bc443a', x + 0.028 * k, y + 0.552, z + 0.115 * k, 0.08, 0.014, 0.096)
  }
  if (t.icon === 'treasure') {
    add(block, '#8f5025', x, y + 0.197, z, 0.626, 0.356, 0.442)
    add(block, '#d3883e', x, y + 0.391, z, 0.638, 0.183, 0.436)
    for (const d of [-0.21, 0.21]) add(block, '#ffc751', x + d, y + 0.264, z, 0.067, 0.464, 0.457)
    add(cube, '#ffc356', x, y + 0.299, z, 0.65, 0.048, 0.453)
    add(block, '#ffdd75', x, y + 0.255, z + 0.243, 0.134, 0.143, 0.046)
  }
  if (t.icon === 'exit') {
    for (const d of [-1, 1]) {
      add(block, '#a16c42', x + d * 0.34, y + 0.53, z, 0.16, 1.06, 0.245)
      add(block, '#ffc25e', x + d * 0.34, y + 0.9, z, 0.19, 0.127, 0.275)
    }
    add(block, '#536074', x, y + 1.05, z, 0.96, 0.18, 0.378)
    add(leaf, '#275a62', x, y + 1.295, z, 1.245, 0.47, 0.731)
    add(diamond, '#ffea9d', x, y + 0.78, z, 0.314, 0.48, 0.315, 0, 0, 0, glass)
  }
  b.pickAs(null)
  landmark(b, t, y)
}
function billboard(ctx, s, x, y, size, ink, badge = false) {
  // Share browser font metrics across nearly identical projected depths.
  size = Math.round(size * 2) / 2
  ctx.font = '900 ' + size + 'px Georgia, "Microsoft YaHei", sans-serif'
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  ctx.lineJoin = 'round'
  if (badge) {
    ctx.fillStyle = '#fff3d5'
    ctx.strokeStyle = '#694e2f'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.arc(x, y, size * 0.69, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
  } else {
    ctx.strokeStyle = '#fff2d395'
    ctx.lineWidth = size * 0.11
    ctx.strokeText(s, x, y)
  }
  ctx.fillStyle = ink
  ctx.fillText(s, x, y + 0.035 * size)
}
function contactShadow() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')
  const shade = ctx.createRadialGradient(64, 64, 10, 64, 64, 64)
  shade.addColorStop(0, 'rgba(21,12,25,.69)')
  shade.addColorStop(0.5, 'rgba(24,15,28,.42)')
  shade.addColorStop(1, 'rgba(30,19,36,0)')
  ctx.fillStyle = shade
  ctx.fillRect(0, 0, 128, 128)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const mesh = new T.Mesh(
    new T.PlaneGeometry(1.03, 0.82),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  )
  mesh.rotation.x = -Math.PI / 2
  return mesh
}

function pedestal() {
  const base = new T.Group()
  for (const [r, y, h, hex] of [
    [0.76, -0.12, 0.07, '#172337'],
    [0.772, -0.082, 0.018, '#da9e4d'],
    [0.754, -0.047, 0.057, '#2a4462'],
    [0.729, -0.012, 0.024, '#425e75'],
  ]) {
    const deck = new T.Mesh(
      new T.CylinderGeometry(r, r, h, 96),
      new T.MeshStandardMaterial({ color: hex }),
    )
    deck.position.y = y
    base.add(deck)
  }
  const inlay = new T.Mesh(
    new T.TorusGeometry(0.657, 0.005, 6, 96),
    new T.MeshBasicMaterial({ color: '#ddb66a' }),
  )
  inlay.rotation.x = Math.PI / 2
  inlay.position.y = 0.002
  base.add(inlay)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')
  const g = ctx.createRadialGradient(256, 230, 0, 256, 230, 320)
  g.addColorStop(0, '#617b91')
  g.addColorStop(0.66, '#223953')
  g.addColorStop(1, '#122037')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 512, 512)
  const backdrop = new T.CanvasTexture(canvas)
  backdrop.colorSpace = T.SRGBColorSpace
  const rimLight = new T.DirectionalLight('#b6dcff', 2.35)
  rimLight.target = base
  base.add(rimLight)
  base.visible = false
  return { base, backdrop, rimLight }
}

export class Valley {
  constructor(canvas, labels, onChange) {
    this.canvas = canvas
    this.labels = labels
    this.ctx = labels.getContext('2d')
    this.onChange = onChange
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    })
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.autoUpdate = false
    this.renderer.shadowMap.type = T.PCFSoftShadowMap
    this.scene = new T.Scene()
    this.scene.background = day
    this.scene.fog = new T.FogExp2('#bfddd9', 0.01)
    this.camera = new T.PerspectiveCamera(37, 1, 0.08, 420)
    this.terrain = new T.Group()
    this.ground = new T.Group()
    this.hints = new T.Group()
    this.water = createWater()
    Object.assign(this, traveler(), pedestal())
    this.scene.add(this.base)
    this.hero.traverse((o) => {
      o.castShadow = false
    })
    this.sun = new T.DirectionalLight('#ffebc6', 2.14)
    const light = this.sun
    light.castShadow = true
    light.shadow.mapSize.set(1536, 1536)
    Object.assign(light.shadow.camera, {
      left: -16,
      right: 16,
      top: 16,
      bottom: -16,
      near: 0.2,
      far: 68,
    })
    light.shadow.camera.updateProjectionMatrix()
    light.shadow.normalBias = 0.025
    light.shadow.bias = -0.00036
    light.shadow.radius = 3
    this.scene.add(
      new T.HemisphereLight('#fcf8ee', '#dde9ff', 1.78),
      light,
      light.target,
      this.terrain,
      this.ground,
      this.water,
      this.hints,
      this.hero,
    )
    this.shadow = contactShadow()
    this.scene.add(this.shadow)
    // Reuse a single instance buffer when several stones sink together.
    this.sinking = new T.InstancedMesh(
      slab,
      new T.MeshStandardMaterial({ color: '#447e9d', roughness: 0.83 }),
      600,
    )
    this.sinking.count = 0
    this.sinking.userData.owners = []
    this.sinking.frustumCulled = false
    this.scene.add(this.sinking)
    this.ray = new T.Raycaster()
    this.pickShape = new T.BoxGeometry(1, 1, 1)
    this.picker = new T.InstancedMesh(this.pickShape, glass, 600)
    this.focus = new T.Vector3()
    this.panKeys = new Set()
    this.aim = new T.Vector3()
    this.hero.rotation.y = -0.08
    this.yaw = -0.5
    this.pitch = 52
    this.follow = this.autoFollow ?? true
    this.top = false
    this.overheadZoom = 0
    this.offset = 0
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    this.motion = null
    this.resize()
    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(canvas)
    this.last = performance.now()
    this.lastDraw = 0
    this.frame = this.frame.bind(this)
    this.frameHandle = requestAnimationFrame(this.frame)
  }
  resize() {
    this.w = this.canvas.clientWidth
    this.h = this.canvas.clientHeight
    if (this.w === 0 || this.h === 0) return
    const dpr = Math.min(devicePixelRatio || 1, 2.25, Math.sqrt(8400000 / (this.w * this.h)))
    if (!this.portrait) {
      const w = Math.round(this.w * dpr),
        h = Math.round(this.h * dpr)
      if (this.labels.width !== w) this.labels.width = w
      if (this.labels.height !== h) this.labels.height = h
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    // Resizing a canvas clears the last painted frame, even when both sizes are unchanged.
    const ratio = Math.min(dpr, Math.sqrt((this.renderBudget ?? 3600000) / (this.w * this.h)))
    if (this.renderer.getPixelRatio() !== ratio) this.renderer.setPixelRatio(ratio)
    if (
      this.canvas.width !== Math.floor(this.w * ratio) ||
      this.canvas.height !== Math.floor(this.h * ratio)
    )
      this.renderer.setSize(this.w, this.h, false)
    this.camera.aspect = this.w / this.h
    this.camera.updateProjectionMatrix()
    this.dirty = true
  }
  draw(view, sameFloor = true) {
    this.finishShift()
    this.labelHits = []
    const prev = this.view
    this.view = view
    if (view.river) this.riverStage().setup(view, this.scene)
    else if (this.river) {
      this.river.dispose()
      this.river = null
    }
    if (view.mill) {
      this.mill ??= new MillReach(this.scene, batch, { cube, block, timber, diamond, glass })
      this.mill.sync(view, prev, this.reduced)
    } else if (this.mill) {
      this.mill.dispose()
      this.mill = null
    }
    if (view.dungeon) {
      this.fleet ??= new Fleet(this, terrainHeight)
      this.fleet.draw(view)
      if (view.battle) this.arena ??= new Arena(this, terrainHeight)
      this.terrain.visible = !view.battle?.shot
      this.arena?.draw(view, prev)
    }
    const { width: w, height: h, tiles } = view
    if (!prev || !sameFloor) {
      landscape(this.terrain, view)
      this.sun.position.set(w / 2 - 10, 19, h / 2 + 9)
      this.sun.target.position.set(w / 2, 0, h / 2)
      this.motion = null
      this.offset = 0
      this.overheadZoom = 0
      this.top = false
      this.follow = this.autoFollow ?? true
      this.hero.rotation.y = -0.08
      this.yaw = -0.5
      this.pitch = 52
    }
    this.sinking.count = 0
    if (!sameFloor || !prev) this.changed = new Map()
    const here = tiles[view.player]
    if (sameFloor && prev && !this.reduced)
      this.openStones(
        tiles.filter((t) => prev.tiles[t.i]?.kind === 'closed' && t.kind === 'open'),
        here,
      )
    this.hero.position.set(here.x, terrainHeight(here) + (view.onboard ? 0.19 : 0), here.z)
    if (!prev || !sameFloor) this.focus.copy(this.followCenter())
    if (this.picker.instanceMatrix.count < tiles.length) {
      this.picker.dispose()
      this.picker = new T.InstancedMesh(this.pickShape, glass, tiles.length)
    }
    this.picker.count = tiles.length
    for (const t of tiles) {
      const y = terrainHeight(t)
      dot.position.set(t.x, y - 0.155, t.z)
      dot.scale.set(0.995, 0.31, 0.995)
      dot.rotation.set(0, 0, 0)
      dot.updateMatrix()
      this.picker.setMatrixAt(t.i, dot.matrix)
    }
    this.picker.boundingSphere = null
    this.remesh()
    this.highlight(null, [], [])
    this.renderer.shadowMap.needsUpdate = true
    this.dirty = true
  }
  remesh() {
    clear(this.ground)
    const b = batch(this.ground)
    for (const l of this.view.lines ?? []) {
      for (let j = 1; j < l.path.length; j++) {
        const a = this.view.tiles[l.path[j - 1]],
          d = this.view.tiles[l.path[j]]
        if (!a || !d) continue
        const x = d.x - a.x,
          z = d.z - a.z,
          length = Math.hypot(x, z)
        const y1 = terrainHeight(a),
          y2 = terrainHeight(d)
        for (const [size, ink, boost] of [
          [0.128, '#163654', 0.061],
          [0.078, l.color, 0.084],
        ]) {
          b.add(
            block,
            ink,
            (a.x + d.x) * 0.5,
            (y1 + y2) * 0.5 + boost,
            (a.z + d.z) * 0.5,
            size,
            0.041,
            Math.hypot(length, y1 - y2) + 0.045,
            Math.atan2(x, z),
            Math.atan2(y1 - y2, length),
            0,
            glass,
          )
        }
      }
    }
    for (const t of this.view.tiles) {
      if (this.view.dungeon) b.bind(t.i)
      const groundY = terrainHeight(t)
      if (t.danger) {
        const c = t.kind === 'open' ? '#ed9077' : '#be4e55'
        for (let j = -2; j <= 2; j++)
          b.add(block, c, t.x + j * 0.18, groundY + 0.016, t.z, 0.102, 0.011, 0.87, 0, 0, 0, glass)
        for (const s of [-1, 1])
          b.add(
            block,
            '#e43f4d',
            t.x,
            groundY + 0.03,
            t.z + s * 0.429,
            0.92,
            0.012,
            0.048,
            0,
            0,
            0,
            glass,
          )
      }
      if (t.cue) {
        const y = groundY + 0.052
        if (t.kind === 'water') {
          for (let k = -1; k <= 1; k++)
            b.add(
              block,
              t.cue === 'selected' ? '#ffbd47' : '#96d4c7',
              t.x + 0.24 * k,
              y,
              t.z,
              0.127,
              0.034,
              0.18,
            )
        } else {
          const color =
            t.cue === 'blocked'
              ? '#ff5259'
              : t.cue === 'survey'
                ? '#79ffef'
                : t.cue === 'landing'
                  ? '#ffb342'
                  : '#fff774'
          b.add(ring, color, t.x, y, t.z, 0.91, 0.64, 0.91, 0, 0, 0, glass)
        }
      }
      if (t.track) {
        for (const n of t.track) {
          const other = this.view.tiles[n],
            dx = other.x - t.x,
            dz = other.z - t.z
          for (const k of [-1, 1])
            b.add(
              cube,
              t.forecast ? '#fbac42' : '#686378',
              t.x + dx * 0.25 + dz * 0.126 * k,
              groundY + 0.02,
              t.z + dz * 0.25 + dx * 0.126 * k,
              dx ? 0.54 : 0.054,
              0.027,
              dx ? 0.054 : 0.54,
            )
        }
      }
      if (t.flow) {
        const a = { north: Math.PI, south: 0, west: -Math.PI / 2, east: Math.PI / 2 }[t.flow]
        for (const k of [-1, 1]) {
          b.add(
            block,
            t.kind === 'open' ? '#326887' : '#a7e3ee',
            t.x + Math.cos(a) * k * 0.095,
            groundY + 0.018,
            t.z - 0.235 - Math.sin(a) * k * 0.095,
            0.237,
            0.01,
            0.038,
            a + k * 0.51,
            0,
            0,
            glass,
          )
        }
      }
      if (!['rock', 'water'].includes(t.kind)) tileGeometry(b, t, terrainHeight(t))
      else if (t.icon && t.icon !== 'tree') landmark(b, t, 0)
      else if (
        t.kind === 'rock' &&
        t.icon === 'tree' &&
        t.x > 0 &&
        t.z > 0 &&
        t.x < this.view.width - 1 &&
        t.z < this.view.height - 1
      ) {
        const turn = t.i * 5.8
        b.add(rock, '#6f8352', t.x, -0.32, t.z, 1.42, 0.98, 1.42, turn)
        if (t.i % 3 !== 2) {
          b.add(timber, '#74523c', t.x, 0.24, t.z, 0.14, 0.54, 0.14)
          for (let j = 0; j < 3; j++)
            b.add(
              leaf,
              ['#215154', '#367767', '#69955d'][j],
              t.x,
              0.45 + 0.24 * j,
              t.z,
              0.91 - 0.16 * j,
              0.73,
              0.91 - 0.16 * j,
              turn,
            )
        } else b.add(rock, '#867d74', t.x, 0.1, t.z, 0.72, 0.61, 0.74, turn)
      }
    }
    b.finish()
    this.props = this.ground.children.filter((mesh) => mesh.userData.owners)
  }
  shift(permutation, active) {
    this.finishShift()
    if (this.reduced || !this.view.dungeon) return Promise.resolve()
    this.changed.clear()
    this.sinking.count = 0
    const groups = []
    const shifts = new Map()
    const tiles = this.view.tiles
    for (const [from, to] of permutation.entries()) {
      if (from === to || !tiles[from] || !tiles[to]) continue
      const a = tiles[from],
        b = tiles[to]
      shifts.set(to, {
        dx: a.x - b.x,
        dz: a.z - b.z,
        x: b.x,
        z: b.z,
        i: to,
        offsetX: 0,
        offsetY: 0,
        offsetZ: 0,
      })
    }
    for (const mesh of this.ground.children) {
      const ids = mesh.userData.tileIds
      if (!ids) continue
      const entries = []
      ids.forEach((id, i) => {
        const row = shifts.get(id)
        if (row) entries.push({ row, at: i * 16 + 12 })
      })
      if (entries.length) groups.push({ mesh, entries, source: mesh.instanceMatrix.array.slice() })
    }
    this.dirty = true
    return new Promise((resolve) => {
      this.cycle = {
        start: performance.now(),
        // Do not accept another walk while a magnetic displacement still controls the pawn.
        duration: this.arena?.fx?.turn ? turnDuration : shifts.size ? 670 : 430,
        groups,
        shifts,
        resolve,
        active,
      }
    })
  }
  finishShift() {
    if (!this.cycle) return
    for (const { mesh, source } of this.cycle.groups) {
      mesh.instanceMatrix.array.set(source)
      mesh.instanceMatrix.needsUpdate = true
    }
    this.cycle.resolve()
    this.cycle = null
    this.dirty = true
    this.renderer.shadowMap.needsUpdate = true
  }
  moveCurrent(now) {
    const cycle = this.cycle
    if (!cycle) return
    const u = clamp((now - cycle.start) / cycle.duration, 0, 1)
    if (u >= 1) {
      this.finishShift()
      return
    }
    const v = 0.5 - 0.5 * Math.cos(u * Math.PI)
    for (const shift of cycle.shifts.values()) {
      const { dx, dz } = shift
      const wraps = Math.hypot(dx, dz) > 1.5
      const factor = 1 - v
      shift.offsetX = wraps
        ? (v < 0.5 ? dx : 0) + Math.sign(dx) * (v < 0.5 ? v : v - 1)
        : dx * factor
      shift.offsetZ = wraps
        ? (v < 0.5 ? dz : 0) + Math.sign(dz) * (v < 0.5 ? v : v - 1)
        : dz * factor
      shift.offsetY = wraps ? -0.53 * Math.sin(Math.PI * v) : 0.095 * Math.sin(Math.PI * v)
    }
    for (const { mesh, entries, source } of cycle.groups) {
      const data = mesh.instanceMatrix.array
      for (const { row, at } of entries) {
        data[at] = source[at] + row.offsetX
        data[at + 1] = source[at + 1] + row.offsetY
        data[at + 2] = source[at + 2] + row.offsetZ
      }
      mesh.instanceMatrix.needsUpdate = true
    }
    this.dirty = true
  }
  highlight(target, path, spots, selected = [], shade = '#ffdc71') {
    clear(this.hints)
    const b = batch(this.hints),
      add = b.add
    const tiles = this.view.tiles
    for (const id of spots) {
      const t = tiles[id]
      if (!t) continue
      const y = terrainHeight(t)
      add(rim, '#925019', t.x, y + 0.046, t.z, 0.8, 0.24, 0.8, 0, 0, 0, glass)
      add(ring, '#ffe577', t.x, y + 0.063, t.z, 0.8, 0.6, 0.8, 0, 0, 0, glass)
    }
    for (const id of selected) {
      const t = tiles[id]
      if (!t) continue
      if (t.kind === 'water') add(block, '#f8c96a', t.x, 0.036, t.z, 0.78, 0.052, 0.78)
      else add(ring, shade, t.x, terrainHeight(t) + 0.066, t.z, 0.88, 0.88, 0.88, 0, 0, 0, glass)
    }
    for (let i = 1; i < path.length; i++) {
      const a = tiles[path[i - 1]],
        t = tiles[path[i]]
      for (let j = 0; j < 3; j++) {
        const u = (j + 0.5) / 3
        add(
          sphere,
          '#ffbc30',
          a.x + (t.x - a.x) * u,
          0.178 + (a.rise ?? 0) * (1 - u) + (t.rise ?? 0) * u,
          a.z + (t.z - a.z) * u,
          0.087,
          0.078,
          0.087,
          0,
          0,
          0,
          glass,
        )
      }
    }
    if (target != null) {
      const t = tiles[target],
        y = terrainHeight(t) + 0.04
      for (const j of [-0.455, 0.455]) {
        add(cube, shade, t.x + j, y, t.z, 0.046, 0.026, 0.956, 0, 0, 0, glass)
        add(cube, shade, t.x, y, t.z + j, 0.956, 0.026, 0.046, 0, 0, 0, glass)
      }
    }
    b.finish()
    this.dirty = true
  }
  followCenter() {
    if (this.view.battle && this.offset >= 0) {
      return this.aim.set((this.view.width - 1) / 2, 0, (this.view.height - 1) / 2 + 0.68)
    }
    if (this.view.dungeon && this.view.width <= 10 && this.w > 1.2 * this.h && this.offset >= 0)
      return this.aim.set((this.view.width - 1) / 2, 0, (this.view.height - 1) / 2 + 0.53)
    const { x, z } = this.hero.position
    const wide = this.w / this.h > 1.15
    const midX = (this.view.width - 1) / 2,
      midZ = (this.view.height - 1) / 2
    const scale = this.distance() / 13
    return this.aim.set(
      x + clamp(midX - x, -(wide ? 1.35 : 0.44) * scale, (wide ? 1.35 : 0.44) * scale),
      this.view.mill ? this.hero.position.y : 0,
      z + clamp(midZ - z, -0.72 * scale, 0.72 * scale),
    )
  }
  distance() {
    const ratio = this.w / this.h
    if (this.top) {
      const { width: w, height: h } = this.view
      // A board diagonal fits at every heading without zooming while rotating.
      const a = Math.abs(Math.cos(this.yaw)),
        b = Math.abs(Math.sin(this.yaw))
      const fit = this.view.dungeon
        ? 1.61 * Math.max((w * a + h * b) / ratio, h * a + w * b)
        : (1.87 * Math.hypot(w, h)) / Math.min(1, ratio)
      return Math.min(fit * Math.exp(this.overheadZoom), this.camera.far - 20)
    }
    if (this.view.battle) {
      // Fit the opponent and all clue edges on portrait screens as well as wide ones.
      // Keep zoom relative to the live canvas so the opening shot can resize back to the board.
      const { width, height } = this.view
      const fit = Math.max(height * 2.07, (width * 1.7) / ratio + height * 0.29)
      return clamp(fit * Math.exp(this.offset), 6.5, this.camera.far - 20)
    }
    return clamp(clamp(9.7 / ratio, 14.7, 23) * Math.exp(this.offset), 6.5, 37)
  }
  center(x, z) {
    this.follow = false
    this.top = false
    this.focus.set(x, 0, z)
    this.dirty = true
  }
  walk(path, arrive) {
    if (path.length < 2 || this.reduced) {
      arrive()
      return
    }
    this.motion = {
      path,
      arrive,
      elapsed: 0,
      duration: Math.min(1950, 165 * (path.length - 1)),
    }
    this.dirty = true
  }
  resetPreview() {
    Object.assign(this.portrait, { yaw: this.hero.rotation.y - 0.58, pitch: 10, zoom: 0 })
    this.dirty = true
  }
  // Keep the board frozen behind the dialog while reusing the existing WebGL context.
  previewIn(slot) {
    if (slot) {
      const still = document.createElement('canvas')
      still.width = this.canvas.width
      still.height = this.canvas.height
      still.setAttribute('aria-hidden', 'true')
      still.className = 'boardStill'
      this.renderer.render(this.scene, this.camera)
      still.getContext('2d').drawImage(this.canvas, 0, 0)
      this.canvas.replaceWith(still)
      slot.append(this.canvas)
      this.portrait = { still }
      this.resetPreview()
      this.scene.background = this.backdrop
      this.base.position.copy(this.hero.position)
    } else if (this.portrait) {
      this.portrait.still.replaceWith(this.canvas)
      this.portrait = null
      this.scene.background = day
      this.last = performance.now()
    }
    if (this.mill) this.mill.root.visible = !this.portrait
    for (const layer of [this.ground, this.hints, this.terrain, this.sinking, this.water])
      layer.visible = !this.portrait
    this.base.visible = !!this.portrait
    this.resize()
    this.dirty = true
  }
  orbit(dx, dy) {
    if (this.portrait) {
      this.portrait.yaw -= dx * 0.009
      this.portrait.pitch = clamp(this.portrait.pitch + dy * 0.17, 0, 65)
      this.dirty = true
      return
    }
    this.yaw -= dx * 0.008
    if (!this.top) this.pitch = clamp(this.pitch + dy * 0.19, 36, 79)
    this.dirty = true
  }
  groundPoint({ x, y }) {
    this.ray.setFromCamera({ x: (x / this.w) * 2 - 1, y: 1 - (y / this.h) * 2 }, this.camera)
    return this.ray.ray.intersectPlane(boardPlane, new T.Vector3())
  }
  pan(from, to) {
    if (this.portrait) return
    // Both rays use the same camera pose. Translate parallel to the board so
    // the point grabbed stays under the cursor even at a shallow viewing angle.
    const a = this.groundPoint(from),
      b = this.groundPoint(to)
    if (!a || !b) return
    this.shiftFocus(a.x - b.x, a.z - b.z)
  }
  shiftFocus(x, z) {
    this.follow = false
    this.focus.x = clamp(this.focus.x + x, 0, this.view.width - 1)
    this.focus.z = clamp(this.focus.z + z, 0, this.view.height - 1)
    this.dirty = true
  }
  panWithKeys(dt) {
    const keys = this.panKeys
    if (!keys?.size || this.portrait) return
    const x = Number(keys.has('KeyD')) - Number(keys.has('KeyA'))
    const z = Number(keys.has('KeyS')) - Number(keys.has('KeyW'))
    if (!x && !z) return
    const step = (this.distance() * 0.85 * Math.min(0.05, dt)) / Math.hypot(x, z)
    const c = Math.cos(this.yaw),
      s = Math.sin(this.yaw)
    this.shiftFocus((x * c + z * s) * step, (z * c - x * s) * step)
  }
  zoom(delta) {
    if (this.portrait) {
      this.portrait.zoom = clamp(this.portrait.zoom + delta, -0.25, 0.28)
      this.dirty = true
      return
    }
    if (this.top) {
      this.overheadZoom = clamp(this.overheadZoom + delta, -1.4, 0.35)
      this.dirty = true
      return
    }
    this.offset = clamp(this.offset + delta, -0.82, 0.88)
    this.dirty = true
  }
  track() {
    this.panKeys.clear()
    this.top = false
    this.follow = this.autoFollow ?? true
    this.focus.copy(this.followCenter())
    this.dirty = true
  }
  overview() {
    if (this.top) {
      this.track()
      return
    }
    this.top = true
    this.overheadZoom = 0
    this.follow = false
    this.focus.set((this.view.width - 1) / 2, 0, (this.view.height - 1) / 2)
    this.dirty = true
  }
  updateCamera(dt) {
    this.panWithKeys(dt)
    const { camera } = this
    if (this.portrait) {
      const { yaw, pitch, zoom } = this.portrait
      const a = pitch * rad,
        d = Math.max(3.91, 2.74 / camera.aspect) * Math.exp(zoom)
      const center = this.aim.copy(this.hero.position)
      center.y += 0.68
      camera.position
        .set(Math.cos(a) * Math.sin(yaw), Math.sin(a), Math.cos(a) * Math.cos(yaw))
        .multiplyScalar(d)
        .add(center)
      this.rimLight.position.set(-Math.sin(yaw + 0.65), 0.7, -Math.cos(yaw + 0.65))
      camera.lookAt(center)
      camera.updateMatrixWorld()
      return
    }
    if (this.follow) {
      const desired = this.followCenter()
      const delta = this.focus.distanceTo(desired)
      if (delta > 0.002) {
        this.focus.lerp(desired, this.reduced ? 1 : 1 - Math.exp(-dt * 10))
        this.dirty = true
      } else this.focus.copy(desired)
    }
    const angle = (this.top ? 89.99 : this.pitch) * rad,
      d = this.distance()
    camera.position.set(
      this.focus.x + d * Math.cos(angle) * Math.sin(this.yaw),
      d * Math.sin(angle) + (this.view?.world || this.view?.mill ? this.focus.y : 0),
      this.focus.z + d * Math.cos(angle) * Math.cos(this.yaw),
    )
    camera.lookAt(this.focus)
    camera.updateMatrixWorld()
  }
  tileAnchor(index) {
    const tile = this.view.tiles[index]
    return this.screen(tile.x, terrainHeight(tile) + 0.1, tile.z)
  }
  pick(x, y) {
    if (!this.view || this.portrait) return null
    // Clues are painted over the scene. Pick them in reverse paint order, including
    // badges offset from occupied cells, before casting a ray at the scenery.
    const label = this.labelHits.findLast((h) => {
      const dx = (x - h.x) / h.w,
        dy = (y - h.y) / h.h
      return h.round ? dx * dx + dy * dy <= 1 : Math.abs(dx) <= 1 && Math.abs(dy) <= 1
    })
    if (label) return label.index
    this.ray.setFromCamera({ x: (x / this.w) * 2 - 1, y: 1 - (y / this.h) * 2 }, this.camera)
    const hit = this.movingHit(this.ray.intersectObject(this.picker, false)[0])
    const boss = this.arena?.pick(this.ray)
    if (boss && (!hit || boss.distance <= hit.distance)) return boss.index
    const skiff = this.mill?.pick(this.ray)
    if (skiff && (!hit || skiff.distance <= hit.distance)) return skiff.index
    const ship = this.fleet?.pick(this.ray)
    if (ship && (!hit || ship.distance <= hit.distance)) return ship.index
    const travelerHit = this.hero.visible ? this.ray.intersectObject(this.hero, true)[0] : undefined
    for (const part of this.ray.intersectObjects(this.props, false)) {
      if (
        (hit && part.distance > hit.distance) ||
        (travelerHit && part.distance > travelerHit.distance)
      )
        break
      const owner = part.object.userData.owners[part.instanceId]
      if (owner != null) return owner
    }
    if (travelerHit && (!hit || travelerHit.distance < hit.distance)) return this.view.player
    if (hit?.object === this.sinking) return this.sinking.userData.owners[hit.instanceId]
    const t = hit ? this.view.tiles[hit.instanceId] : null
    return t && t.kind !== 'rock' && (t.kind !== 'water' || t.cue) ? t.i : null
  }
  screen(x, y, z) {
    const v = new T.Vector3(x, y, z).project(this.camera)
    return {
      x: ((v.x + 1) * this.w) / 2,
      y: ((1 - v.y) * this.h) / 2,
      visible: v.z < 1 && v.z > -1,
    }
  }

  // Lane arrows describe board directions. Keep the branch letter upright as the camera turns.
  projectedLabel(label) {
    const axis = '→↓←↑'.indexOf(label.at(-1))
    if (axis < 0) return label
    const angle = this.yaw + (axis * Math.PI) / 2
    const vertical = Math.sin(angle) * (this.top ? 1 : Math.sin(this.pitch * rad))
    const octant = Math.round((Math.atan2(vertical, Math.cos(angle)) * 4) / Math.PI)
    return label.slice(0, -1) + '→↘↓↙←↖↑↗'[(octant + 8) % 8]
  }
  paintClues(now, tiles = this.view.tiles) {
    const { ctx, hero } = this
    this.labelHits.length = 0
    const clue = (index, s, x, y, size, ink, badge) => {
      billboard(ctx, s, x, y, size * (this.textScale ?? 1), ink, badge)
      this.labelHits.push({
        index,
        x,
        y,
        w: size * (badge ? 0.69 : 0.39),
        h: size * (badge ? 0.69 : 0.48),
        round: !!badge,
      })
    }
    ctx.clearRect(0, 0, this.w, this.h)
    if (this.cycle) {
      const u = clamp((now - this.cycle.start) / this.cycle.duration, 0, 1)
      for (const id of this.cycle.active) {
        const m = this.view.tiles[id]
        if (!m) continue
        const p = this.screen(m.x, 0.36, m.z)
        const r = (this.h / this.distance()) * (0.62 + 1.1 * u)
        ctx.strokeStyle = 'rgba(255,219,126,' + (1 - u) + ')'
        ctx.beginPath()
        ctx.ellipse(p.x, p.y, r, r * 0.7, 0, 0, Math.PI * 2)
        ctx.lineWidth = 3
        ctx.stroke()
      }
    }
    // Paint signs under clues so even a tilted lane badge cannot hide a neighboring number.
    for (const t of tiles) {
      if (t.kind === 'water') continue
      if (
        t.label &&
        (!this.top ||
          t.icon ||
          t.dock ||
          t.loose >= 0 ||
          this.view.battle ||
          this.h / this.distance() > 17)
      ) {
        const badge = t.icon || t.number || t.mark || t.kind === 'flag' || t.dock
        const actor = t.icon === 'boss'
        const p = this.screen(
          t.x,
          terrainHeight(t) + (t.icon && !actor && !this.top ? 1.1 : 0.09),
          t.z,
        )
        const projected = (this.h / this.distance()) * 1.45
        if (actor) {
          // Keep echo IDs on the occupied square, clear of the surveyed tile behind the actor.
          p.y += projected * 0.26
          p.x -= projected * 0.25
        } else if (badge) {
          p.y -= projected * (t.icon && !this.top ? 0.2 : 0.26)
          p.x -= projected * 0.16
        }
        if (t.dock) {
          p.x += projected * 0.19
          p.y += projected * 0.68
        }
        if (t.i === this.view.player && !t.dock && t.icon !== 'boss') {
          p.x -= projected * 0.31
          p.y -= projected * 0.31
        }
        if (p.visible) {
          const size = clamp((this.h / this.distance()) * 0.28, this.top ? 8 : 11, 20)
          const ink = t.lit ? '#0d685a' : '#5f381d'
          const w = t.label.length * size * 0.63 + 10
          ctx.fillStyle = '#fff2d6'
          ctx.beginPath()
          ctx.roundRect(p.x - w / 2, p.y - size / 2 - 3, w, size + 6, 6)
          ctx.fill()
          ctx.fillStyle = ink
          ctx.font = 'bold ' + size + 'px system-ui'
          ctx.textBaseline = 'middle'
          ctx.textAlign = 'center'
          ctx.fillText(this.projectedLabel(t.label), p.x, p.y)
          this.labelHits.push({ index: t.i, x: p.x, y: p.y, w: w / 2, h: size / 2 + 3 })
        }
      }
    }
    const head = this.screen(hero.position.x, hero.position.y + 1.1, hero.position.z)
    for (const t of tiles) {
      if (t.kind === 'water' || t.kind === 'rock') continue
      if (!t.number && !t.mark && t.kind !== 'flag' && t.icon !== 'exit' && !this.changed.has(t.i))
        continue
      const y = terrainHeight(t)
      const shift = this.cycle?.shifts.get(t.i)
      if (shift?.offsetY < -0.1) continue
      const p = this.screen(
        t.x + (shift?.offsetX ?? 0),
        y + 0.02 + (shift?.offsetY ?? 0),
        t.z + (shift?.offsetZ ?? 0),
      )
      if (this.changed.has(t.i) && now - this.changed.get(t.i) < 178) continue
      if (!p.visible || p.x < 0 || p.y < 0 || p.x > this.w || p.y > this.h) continue
      const dist = this.camera.position.distanceTo(new T.Vector3(t.x, y, t.z))
      const cell = this.h / (2 * dist * Math.tan(this.camera.fov * rad * 0.5))
      const tight = this.top || cell < 27
      const movingOver =
        Math.hypot(t.x - hero.position.x, t.z - hero.position.z) < 0.57 ||
        this.view.fleet?.some((v) => v.index === t.i)
      // If a number projects onto the hood, move it to the far edge of its own tile.
      const dx = p.x - head.x,
        dy = p.y - head.y
      const overlap = !movingOver && Math.hypot(dx, dy) < 0.75 * cell
      if (overlap) {
        const side = dx < 0 ? -1 : 1
        p.x += 0.32 * cell * side
        p.y += 0.23 * cell * (dy < 0 ? -1 : 1)
      }
      const badge = movingOver || overlap || t.icon || t.label || t.station != null || t.loose >= 0
      const number = t.number
      if (number) {
        const bx = badge && !overlap ? 0.246 * cell : 0,
          by = badge && !overlap ? 0.193 * cell : 0
        const size = Math.max(tight ? 8 : 12, cell * (badge ? 0.266 : 0.444))
        clue(t.i, String(number), p.x + bx, p.y + by, size, numberInk[number], badge)
      }
      if (t.mark === 'safe' || t.mark === 'note' || t.mark === 'triggered') {
        clue(
          t.i,
          markGlyph[t.mark],
          p.x,
          p.y,
          Math.max(10, cell * 0.34),
          t.mark === 'safe' ? '#007362' : t.mark === 'triggered' ? '#bd281a' : '#087298',
          true,
        )
      } else if (t.kind === 'flag' && (this.top || t.mark === 'mine')) {
        clue(
          t.i,
          t.mark === 'mine' ? '!' : '⚑',
          p.x,
          p.y,
          Math.max(9, cell * 0.245),
          t.mark === 'mine' ? '#a72a10' : '#c13b27',
          true,
        )
      }
      if (t.icon === 'exit' && !this.top && this.view.exitLabel) {
        let q = this.screen(t.x, 1.8 + y, t.z)
        ctx.fillStyle = '#112839ed'
        ctx.beginPath()
        ctx.roundRect(q.x - 23, q.y - 12, 46, 24, 8)
        ctx.fill()
        ctx.fillStyle = '#ffdc8d'
        ctx.font = 'bold 13px sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(this.view.exitLabel, q.x, q.y)
        this.labelHits.push({ index: t.i, x: q.x, y: q.y, w: 23, h: 12 })
      }
      if (this.changed.has(t.i)) {
        const u = clamp((now - this.changed.get(t.i)) / 460, 0, 1)
        if (u < 1) {
          ctx.strokeStyle = 'rgba(255,230,141,' + (1 - u) + ')'
          ctx.lineWidth = 2
          ctx.beginPath()
          ctx.ellipse(p.x, p.y, 0.58 * u * cell, 0.38 * u * cell, 0, 0, Math.PI * 2)
          ctx.stroke()
          for (let j = 0; j < 5; j++) {
            ctx.fillStyle = 'rgba(255,249,183,' + (1 - u) + ')'
            ctx.fillRect(
              p.x + Math.sin((j * 6.28) / 5) * u * cell * 0.48,
              p.y - u * cell * (0.4 + (j % 3) * 0.22),
              3,
              3,
            )
          }
        }
      }
    }
  }
  movingHit(hit) {
    if (!this.sinking.count) return hit
    const moving = this.ray.intersectObject(this.sinking, false)[0]
    return moving && (!hit || moving.distance < hit.distance) ? moving : hit
  }
  openStones(tiles, here, now = performance.now()) {
    if (this.reduced) return
    for (const t of tiles)
      this.changed.set(t.i, now + Math.min(130, Math.hypot(here.x - t.x, here.z - t.z) * 24))
    if (this.changed.size > this.sinking.instanceMatrix.count) {
      const old = this.sinking
      this.sinking = new T.InstancedMesh(old.geometry, old.material, this.changed.size * 2)
      this.sinking.count = 0
      this.sinking.userData.owners = []
      this.sinking.frustumCulled = false
      this.scene.add(this.sinking)
      old.removeFromParent()
      old.dispose()
    }
    this.dirty = true
  }
  lowerTiles(now) {
    if (!this.changed.size) return
    let n = 0
    for (const [id, time] of this.changed) {
      if (now - time > 460) {
        this.changed.delete(id)
        continue
      }
      const t = this.view.tiles[id]
      const h = this.slabHeight(id, now)
      if (!h) continue
      dot.position.set(t.x, terrainHeight(t) + h / 2, t.z)
      dot.scale.set(0.953, h / 0.25, 0.953)
      dot.rotation.set(0, 0, 0)
      dot.updateMatrix()
      this.sinking.userData.owners[n] = id
      this.sinking.setMatrixAt(n++, dot.matrix)
    }
    this.sinking.count = n
    this.sinking.boundingSphere = null
    this.sinking.instanceMatrix.needsUpdate = true
  }
  slabHeight(id, now) {
    const time = this.changed.get(id)
    if (time == null) return 0
    const u = clamp((now - time) / 230, 0, 1)
    return 0.285 * (1 - u * u * (3 - 2 * u))
  }
  surface(tile, now) {
    return (
      terrainHeight(tile) +
      this.slabHeight(tile.i, now) +
      (this.view.onboard && tile.dock ? 0.19 : 0)
    )
  }
  stride(a, b, v, now, turn) {
    const floor = this.surface(a, now) * (1 - v) + this.surface(b, now) * v
    this.hero.position.set(a.x + (b.x - a.x) * v, floor, a.z + (b.z - a.z) * v)
    this.hero.rotation.y +=
      directionAngle(Math.atan2(b.x - a.x, b.z - a.z), this.hero.rotation.y) * turn
  }
  animate(now, dt) {
    const { hero, motion } = this
    let speed = 0
    this.climbing = false
    if (motion && !this.portrait && !this.inputBlocked?.()) {
      motion.elapsed += dt * 1000
      const u = clamp(motion.elapsed / motion.duration, 0, 1)
      let p = u * (motion.path.length - 1)
      if (motion.arrival) {
        const times = motion.arrival
        let k = Math.floor(motion.distance)
        while (k < times.length - 2 && times[k + 1] <= motion.elapsed) k++
        p = k + clamp((motion.elapsed - times[k]) / (times[k + 1] - times[k]), 0, 1)
        motion.distance = p
      }
      const j = Math.min(Math.floor(p), motion.path.length - 2),
        v = p - j
      const a = this.view.tiles[motion.path[j]],
        b = this.view.tiles[motion.path[j + 1]]
      this.stride(a, b, v, now, 0.57)
      speed = Math.sin(p * Math.PI * (this.climbing ? 8 : 2))
      if (u === 1) {
        this.motion = null
        motion.arrive()
        hero.position.y = this.surface(this.view.tiles[this.view.player], now)
        this.dirty = true
      }
    } else if (!this.portrait && !motion)
      hero.position.y = this.surface(this.view.tiles[this.view.player], now)
    this.shadow.position.set(hero.position.x, hero.position.y + 0.017, hero.position.z)
    const tilt = this.portrait ? 0.042 : clamp((this.pitch - 8) * 0.54, 0, 29) * rad
    this.pose(
      now,
      speed,
      !!this.motion && !this.portrait,
      tilt,
      this.reduced,
      this.climbing,
      this.portrait ? null : this.dramaticCue,
    )
  }
  /** Create only when this chapter needs a set or a location prop. */
  riverStage() {
    return (this.river ??= new RiverStage(batch, { block, leaf, timber, sphere, diamond, glass }))
  }
  /** A victory interrupted before settlement can resume at its landmark in the field. */
  hasRiverCue() {
    return (
      this.dramaticCue &&
      !this.portrait &&
      (this.view.river ||
        [
          'wheel-flood',
          'sail-release',
          'sail-road',
          'reed-arrival',
          'recollection-light',
          'ferry-lead',
        ].includes(this.dramaticCue.scene))
    )
  }
  /** Reuse the renderer for a temporary performance without taking ownership of the field camera. */
  playRiverScene(now) {
    if (!this.hasRiverCue()) return false
    if (!this.riverStage().render(this, now)) return false
    if (this.dirty) this.onChange()
    this.lastDraw = now
    this.dirty = false
    return true
  }
  frame(now) {
    this.frameHandle = requestAnimationFrame(this.frame)
    if (!this.view || document.hidden || (this.blocked && !this.portrait) || !this.w || !this.h)
      return
    if (
      !this.dirty &&
      !this.panKeys.size &&
      (this.portrait || (!this.motion && !this.changed.size)) &&
      this.reduced &&
      !this.arena?.fx &&
      !this.fleet?.trip &&
      !this.view.battle?.shot
    )
      return
    const deadline = nextFrameTime(now, this.fps, this.nextDraw)
    if (deadline === null) return
    this.nextDraw = deadline
    const dt = Math.min(0.1, (now - this.last) / 1000)
    this.last = now
    if (this.playRiverScene(now)) return
    if (this.river?.rotor)
      this.river.rotor.rotation.y =
        (this.reduced ? 0 : now * 0.00027) + (this.view.height === 27 ? 1 : -1) * 0.12
    this.animate(now, dt)
    this.fleet?.animate(now)
    this.mill?.animate(now, this.reduced, this.dramaticCue, this.view, this.hero)
    this.moveCurrent(now)
    this.arena?.animate(now)
    if (this.portrait) this.combat?.poseSpecimen(now)
    if (this.mill && this.dramaticCue && !this.portrait)
      this.mill.shot(this.camera, this.hero, this.dramaticCue.scene)
    else if (!this.arena?.cinematic(now)) this.updateCamera(dt)
    if (!this.portrait) this.lowerTiles(now)
    this.water.material.uniforms.uTime.value = this.reduced ? 0 : now / 1000
    this.renderer.render(this.scene, this.camera)
    if (this.portrait) {
      this.dirty = false
      this.lastDraw = now
      return
    }
    if (this.dirty || this.changed.size || this.motion) {
      if (this.view.battle?.shot || (this.view.mill && this.dramaticCue)) {
        this.ctx.clearRect(0, 0, this.w, this.h)
        this.labelHits.length = 0
        if (this.view.mill) this.onChange()
      } else {
        this.paintClues(now)
        this.fleet?.drawRoutes()
        this.arena?.clues()
        this.onChange()
      }
    }
    this.lastDraw = now
    this.dirty = !!(
      this.motion ||
      this.cycle ||
      this.arena?.fx ||
      this.view.battle?.shot ||
      this.fleet?.trip ||
      this.changed.size ||
      (this.follow && this.focus.distanceTo(this.followCenter()) > 0.002)
    )
  }
  dispose() {
    this.finishShift()
    this.river?.dispose()
    this.mill?.dispose()
    this.arena?.dispose()
    this.fleet?.stop()
    cancelAnimationFrame(this.frameHandle)
    this.observer.disconnect()
    for (const g of [this.terrain, this.ground, this.hints]) clear(g)
    this.sinking.dispose()
    this.picker.dispose()
    this.pickShape.dispose()
    this.scene.traverse((o) => {
      if (o.isMesh) {
        o.geometry.dispose()
        o.material.dispose()
      }
    })
    this.shadow.material.map.dispose()
    this.backdrop.dispose()
    this.sun.shadow.dispose()
    this.renderer.dispose()
  }
}

// The overworld batches the same stones, flags and footbridges into camera-sized chunks.
export {
  landmark,
  tileGeometry,
  terrainHeight,
  cube,
  block,
  rock,
  leaf,
  timber,
  diamond,
  glass,
  mat,
}
