import { landmarkX } from '../landmarks.mjs'
import { reliefDetail, gully } from './crags.mjs'
import { chasm, highBridge, shelfHeight } from './terrain.mjs'
import { refreshBounds } from '../bevel.mjs'
import { waymark } from './waymarks.mjs'
import { district } from './district.mjs'
import * as T from 'three'
import { size, width, height, index, hash, chunk, lodges, garden, valley } from './terrain.mjs'
import {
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
  landmark as feature,
} from '../valley.mjs'

const dummy = new T.Object3D(),
  color = new T.Color()
const canopy = new T.CylinderGeometry(0.26, 0.83, 1, 6)
const roof = new T.CylinderGeometry(0.04, 0.95, 1, 4).rotateY(Math.PI / 4)
const light = new T.MeshBasicMaterial({ color: '#fff3af' })
const pebble = new T.IcosahedronGeometry(0.5)
// Broad, overlapping cloud banks use cool, unlit scattering to avoid casting dark shadows.
const cloud = new T.SphereGeometry(1, 14, 9)
const vapor = new T.ShaderMaterial({
  vertexShader: `varying vec3 world; varying vec3 normalV;
 void main(){
   vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);
   world=p.xyz;
   normalV=normalize(mat3(instanceMatrix)*normal);
   gl_Position=projectionMatrix*viewMatrix*p;
 }`,
  fragmentShader: `varying vec3 world; varying vec3 normalV;
 void main(){
   float lift=smoothstep(.35,2.35,world.y);
   float lit=dot(normalize(normalV),normalize(vec3(-.5,1.,-.2)))*.095;
   float drift=sin(world.x*.83-world.z*.45)*.05;
   gl_FragColor=vec4(mix(vec3(.495,.657,.787),vec3(.96,.986,1.),clamp(.18+lift*.7+lit+drift,0.,1.)),1.);
   #include <colorspace_fragment>
 }`,
})
const reed = new T.CylinderGeometry(0.5, 0.52, 1, 4)
const clump = new T.ConeGeometry(0.5, 1, 4)
const nearBoard = (land, x, z) =>
  land.tiles[index(x, z)] ||
  land.tiles[index(x + 1, z)] ||
  land.tiles[index(x - 1, z)] ||
  land.tiles[index(x, z + 1)] ||
  land.tiles[index(x, z - 1)]
const inWorld = (x, z) => x >= 0 && x < width && z >= 0 && z < height
const sandy = ['#e3c184', '#dfb679', '#e6c88e', '#f2d598']
const grass = ['#90ac69', '#9fab65', '#a9bc72', '#9cb369']
const hills = ['#887778', '#91818a', '#746975', '#9a8e89']

// Pooled batches own their matrix and color buffers, never the shared geometry or materials.
class ChunkSlot {
  constructor(parent) {
    this.group = new T.Group()
    parent.add(this.group)
    this.batches = new Map()
    this.tiles = []
    this.fog = new Uint8Array(size * size)
    this.pickAs = (i) => {
      this.owner = i
    }
    this.add = (shape, tint, x, y, z, w, h, d, ay = 0, ax = 0, az = 0, material = mat) => {
      const id = shape.id + ':' + material.id
      let mesh = this.batches.get(id)
      if (!mesh || mesh.count === mesh.instanceMatrix.count) {
        const old = mesh
        mesh = new T.InstancedMesh(shape, material, old ? 2 * old.count : shape === cube ? 256 : 16)
        mesh.castShadow = material === mat && shape !== cube
        mesh.receiveShadow = material === mat
        mesh.frustumCulled = true
        mesh.count = 0
        mesh.userData.owners = []
        if (old) {
          mesh.instanceMatrix.array.set(old.instanceMatrix.array)
          mesh.setColorAt(0, color)
          mesh.instanceColor.array.set(old.instanceColor.array)
          mesh.count = old.count
          mesh.userData.owners = old.userData.owners
          old.removeFromParent()
          old.dispose()
        }
        this.group.add(mesh)
        this.batches.set(id, mesh)
      }
      dummy.position.set(x, y, z)
      dummy.scale.set(w, h, d)
      dummy.rotation.set(ax, ay, az, 'YXZ')
      dummy.updateMatrix()
      mesh.setMatrixAt(mesh.count, dummy.matrix)
      mesh.setColorAt(mesh.count, color.set(tint))
      mesh.userData.owners[mesh.count++] = this.owner
    }
  }
  fill(land, cx, cz) {
    this.owner = null
    this.origin = index(cx * size, cz * size)
    this.bounds = new T.Box3(
      new T.Vector3(cx * size - 2, -1, cz * size - 2),
      new T.Vector3((cx + 1) * size + 1.5, 8, (cz + 1) * size + 1.5),
    )
    this.tiles.length = 0
    for (const m of this.batches.values()) m.count = 0
    for (let z = cz * size; z < (cz + 1) * size; z++)
      for (let x = cx * size; x < (cx + 1) * size; x++) {
        const i = index(x, z),
          t = land.tiles[i]
        if (land.world) this.fog[(z % size) * size + (x % size)] = land.world.visible[i]
        if (land.world && !land.world.visible[i]) {
          const offset = hash(x, z, 7)
          const ridge = Math.sin(x * 0.54 + z * 0.72) * 0.22 + Math.cos(z * 0.39 - x * 0.31) * 0.18
          this.add(cube, '#c8dcec', x, -0.35, z, 1.02, 1.14, 1.02, 0, 0, 0, glass)
          if ((x + z) % 2 === 0) {
            this.add(
              cloud,
              '#fff',
              x + (offset - 0.5) * 0.48,
              0.49 + ridge * 0.68,
              z,
              1.36 + offset * 0.52,
              0.54 + offset * 0.4,
              1.1,
              offset,
              0,
              0,
              vapor,
            )
            if (offset > 0.52)
              this.add(
                cloud,
                '#fff',
                x + 0.41,
                1.03 + ridge,
                z - 0.12,
                1.75,
                0.73 + ridge,
                1.07,
                0.4,
                0,
                0,
                vapor,
              )
          }
          continue
        }
        if (t?.kind === 'rock') {
          this.tiles.push(t)
          this.add(cube, '#947b57', x, -0.33, z, 1, 0.65, 1)
          feature(this, t, 0)
          continue
        }
        if (t) {
          // A suspended deck still needs the ravine floor under it at an oblique angle.
          if (t.bridge && highBridge.has(i)) gully(this.add, i, x, z)
          this.tiles.push(t)
          this.owner = i
          if (!t.bridge) {
            const rise = t.rise ?? 0
            this.add(cube, rise ? '#93634b' : '#9e7856', x, -0.33 + rise / 2, z, 1, 0.36 + rise, 1)
          }
          tileGeometry(this, t, terrainHeight(t))
          if (t.rise) reliefDetail(this.add, t)
          this.owner = i
          if (t.footing) {
            for (const side of [-1, 1]) {
              this.add(
                cube,
                '#fff4ba',
                t.x + 0.348 * side,
                terrainHeight(t) + 0.043,
                t.z - 0.35,
                0.12,
                0.024,
                0.049,
                0,
                0,
                0,
                glass,
              )
              this.add(
                cube,
                '#fff4ba',
                t.x + 0.381 * side,
                terrainHeight(t) + 0.044,
                t.z - 0.307,
                0.05,
                0.024,
                0.123,
                0,
                0,
                0,
                glass,
              )
            }
          }
          if (t.danger) {
            const y = terrainHeight(t)
            for (let k = -2; k <= 2; k++)
              this.add(
                block,
                t.forecast && (!t.overlap || k % 2 === 0)
                  ? '#24a0ea'
                  : t.kind === 'open'
                    ? '#ee6a51'
                    : '#bd3648',
                t.x + k * 0.173,
                y + 0.028,
                t.z,
                0.111,
                0.016,
                0.88,
                0,
                0,
                0,
                glass,
              )
            for (const side of [-1, 1])
              this.add(
                block,
                t.forecast ? '#99f2ff' : '#e63f34',
                t.x,
                y + 0.032,
                t.z + side * 0.414,
                0.91,
                0.026,
                0.05,
              )
          }
          const route = land.world?.guidePath
          const step = route?.indexOf(i) ?? -1
          if (step > 0) {
            // Keep the center of a numbered square free. Chevrons lie flat on the actual slope.
            const before = land.tiles[route[step - 1]]
            const next = land.tiles[route[step + 1]]
            const dx = next ? next.x - x : x - before.x
            const dz = next ? next.z - z : z - before.z
            const angle = Math.atan2(-dz, dx)
            const y = terrainHeight(t) + 0.058
            for (const k of [-1, 1]) {
              const u = x + 0.26 * dx + 0.085 * k * dz
              const v = z + 0.26 * dz - 0.085 * k * dx
              this.add(block, '#10595c', u, y, v, 0.32, 0.016, 0.116, angle - k * 0.88)
              this.add(block, '#eaffdc', u, y + 0.014, v, 0.26, 0.015, 0.058, angle - k * 0.88)
            }
          }
          if (t.label === '★' && land.world?.hunt) {
            const y = terrainHeight(t)
            this.add(diamond, '#ffbe39', t.x, y + 0.52, t.z, 0.46, 0.78, 0.46)
            this.add(timber, '#784530', t.x, y + 0.14, t.z, 0.17, 0.36, 0.17)
          }
          if (t.icon === 'waypost') {
            const a = t.heading ?? 0
            const y = terrainHeight(t) + 0.05
            for (const k of [-1, 1]) {
              this.add(
                cube,
                '#69452e',
                x - 0.07 * Math.cos(a),
                y,
                z - 0.07 * Math.sin(a),
                0.61,
                0.028,
                0.36,
                -a,
              )
              this.add(
                cube,
                '#ffe4a7',
                x - 0.07 * Math.cos(a),
                y + 0.021,
                z - 0.07 * Math.sin(a),
                0.42,
                0.025,
                0.16,
                -a,
              )
              this.add(
                cube,
                '#ffe4a7',
                x + 0.1 * Math.cos(a) + k * 0.122 * Math.sin(a),
                y + 0.025,
                z + 0.1 * Math.sin(a) - k * 0.122 * Math.cos(a),
                0.34,
                0.025,
                0.12,
                -a - k * 0.8,
              )
            }
          } else if (t.icon === 'survey') {
            const y = terrainHeight(t)
            this.add(timber, '#6a4931', x - 0.31, y + 0.4, z - 0.26, 0.066, 0.7, 0.066)
            this.add(
              diamond,
              '#ffb82c',
              x - 0.31,
              y + 0.83,
              z - 0.26,
              0.23,
              0.35,
              0.23,
              0,
              0,
              0,
              glass,
            )
          }
          if (t.site || t.chute) landmark(this.add, t)
          if (t.plot) district(this, t, land.world.interior)
          this.owner = null
        } else {
          scenery(this.add, land, x, z)
        }
      }
    for (const m of this.batches.values()) {
      m.visible = !!m.count
      if (!m.visible) continue
      refreshBounds(m, this.bounds)
      m.instanceMatrix.needsUpdate = true
      m.instanceColor.needsUpdate = true
      m.boundingSphere = m.userData.box.getBoundingSphere(m.boundingSphere ?? new T.Sphere())
    }
  }
  dispose() {
    this.group.removeFromParent()
    for (const m of this.batches.values()) m.dispose()
    this.batches.clear()
  }
}

function pine(add, x, z, y, s, r) {
  add(timber, '#704734', x, y + 0.23 * s, z, 0.145 * s, 0.67 * s, 0.145 * s)
  const palette =
    r < 0.22
      ? ['#99482b', '#d9792b', '#f5a538', '#f7cc63']
      : r < 0.6
        ? ['#194e48', '#21665a', '#318171', '#71a977']
        : ['#214458', '#276065', '#478671', '#7db180']
  for (let j = 0; j < 4; j++) {
    const k = s * (0.48 - j * 0.065)
    add(
      j === 3 ? leaf : canopy,
      palette[j],
      x,
      y + s * (0.5 + j * 0.25),
      z,
      j === 3 ? k * 1.8 : k,
      s * (0.48 - j * 0.025),
      j === 3 ? k * 1.8 : k,
      r * 3 + j,
    )
  }
}

function house(add, x, z, blue) {
  const tile = blue ? '#37628a' : '#ad4931',
    edge = blue ? '#4f96ad' : '#da7044'
  add(block, '#67422e', x, 0.18, z, 1.96, 0.4, 1.58)
  add(block, '#f3c581', x, 0.85, z, 1.78, 1.18, 1.36)
  for (const s of [-1, 1]) {
    add(timber, '#704332', x + s * 0.79, 0.81, z + 0.67, 0.13, 1.31, 0.14)
    add(block, '#724335', x + s * 0.51, 0.9, z + 0.69, 0.37, 0.47, 0.1)
    add(cube, '#ffe989', x + s * 0.51, 0.92, z + 0.75, 0.255, 0.34, 0.045, 0, 0, 0, light)
    add(cube, '#794032', x + s * 0.51, 0.9, z + 0.78, 0.034, 0.38, 0.02)
  }
  add(block, '#704033', x, 0.7, z + 0.69, 0.46, 0.93, 0.14)
  add(diamond, '#ffc751', x + 0.103, 0.69, z + 0.78, 0.07, 0.07, 0.07)
  for (let j = 0; j < 3; j++)
    add(
      roof,
      j === 0 ? tile : edge,
      x,
      1.52 + 0.214 * j,
      z,
      1.86 - 0.39 * j,
      1.02 - 0.25 * j,
      1.46 - 0.32 * j,
    )
  add(block, '#603b2e', x, 2.05, z, 0.59, 0.12, 0.48)
  add(timber, '#f6bc4e', x, 2.29, z, 0.05, 0.63, 0.05)
  add(cube, '#f15738', x + 0.226, 2.5, z, 0.46, 0.23, 0.036, 0, 0, -0.08)
  add(block, '#956342', x, 0.155, z + 0.94, 0.76, 0.21, 0.39)
}

function lantern(add, x, z, y) {
  add(timber, '#7a4c29', x, y + 0.49, z, 0.105, 0.98, 0.105)
  add(block, '#463139', x, y + 0.99, z, 0.27, 0.08, 0.27)
  add(block, '#ffda76', x, y + 1.135, z, 0.204, 0.26, 0.204, 0, 0, 0, light)
  add(roof, '#814331', x, y + 1.35, z, 0.34, 0.205, 0.34)
  add(diamond, '#ffb946', x, y + 1.46, z, 0.085, 0.15, 0.085)
}

function landmark(add, t) {
  const { x, z } = t
  if (t.site?.claims?.has(t.i)) {
    const y = terrainHeight(t) + 0.02
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        add(timber, '#e7a552', x + a * 0.36, y, z + b * 0.36, 0.082, 0.035, 0.082)
  }
  if (t.chute)
    for (const s of [-1, 1]) {
      add(cube, '#885c3f', x + 0.16 * s, 0.085, z, 0.44, 0.03, 0.076, -s * 0.61)
    }
  if (t.station == null) return
  const y = terrainHeight(t)
  if (t.site.id === 'lights') {
    add(block, '#604137', x, y + 0.13, z, 0.54, 0.25, 0.54)
    add(timber, '#d7a456', x, y + 0.36, z, 0.28, 0.3, 0.28)
    add(
      block,
      t.lit ? '#ffdf65' : '#496286',
      x,
      y + 0.68,
      z,
      0.43,
      0.54,
      0.43,
      0,
      0,
      0,
      t.lit ? glass : mat,
    )
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        add(timber, '#60351b', x + a * 0.186, y + 0.68, z + b * 0.186, 0.046, 0.56, 0.046)
    add(roof, t.lit ? '#c06029' : '#365069', x, y + 1.07, z, 0.53, 0.31, 0.53)
    add(diamond, '#eeb458', x, y + 1.28, z, 0.095, 0.15, 0.095)
    if (t.lit)
      for (let j = 0; j < 5; j++)
        add(
          diamond,
          '#ffdf7d',
          x + 0.31 * Math.cos(j * 1.23),
          y + 0.94 + j * 0.117,
          z + 0.32 * Math.sin(j * 1.23),
          0.046,
          0.09,
          0.046,
          0,
          0,
          0,
          glass,
        )
  } else {
    add(block, '#7a4b2c', x, y + 0.08, z, 0.72, 0.17, 0.62)
    for (const s of [-1, 1]) {
      add(block, '#7b4c2c', x + s * 0.26, y + 0.29, z, 0.093, 0.4, 0.23)
      add(timber, '#dc9840', x + s * 0.25, y + 0.5, z, 0.45, 0.09, 0.45, 0, 0, Math.PI / 2)
    }
    add(timber, t.lit ? '#47d3aa' : '#f7c764', x, y + 0.48, z, 0.32, 0.44, 0.32, 0, 0, Math.PI / 2)
    add(timber, '#7a4b2c', x + 0.35, y + 0.62, z, 0.074, 0.34, 0.074)
    add(timber, '#ffb03c', x + 0.4, y + 0.8, z, 0.079, 0.21, 0.079, 0, 0, Math.PI / 2)
  }
}
function scenery(add, land, x, z) {
  const i = index(x, z),
    rand = (k) => hash(x, z, k),
    r = rand(2),
    v = rand(4)
  if (chasm.has(i)) return gully(add, i, x, z)
  const mark = land.world?.sights?.get(i)
  if (mark) {
    const y = shelfHeight(i)
    add(cube, '#9e7856', x, -0.33 + y / 2, z, 1, 0.68 + y, 1)
    waymark(add, mark, x, z, y)
    return
  }
  const west = valley(x, z)
  const near = nearBoard(land, x, z)
  const site = garden(i)
  if (!site && (land.world?.water ?? land.water).has(i)) {
    if (near || r < 0.135) {
      add(
        cube,
        '#bcf5dc',
        x - 0.14,
        -0.298,
        z,
        0.12 + 0.49 * v,
        0.012,
        0.027,
        v * 0.48,
        0,
        0,
        glass,
      )
      if (r < 0.3) {
        for (let j = 0; j < 3; j++)
          add(
            timber,
            '#53936b',
            x + v * 0.3 + 0.12 * j,
            -0.293,
            z - 0.3 + 0.16 * j,
            0.22,
            0.025,
            0.22,
            j,
          )
        add(diamond, '#ffc2c7', x + v * 0.3 + 0.12, -0.22, z - 0.14, 0.13, 0.18, 0.13)
      }
    }
    return
  }
  const ridge =
    !near && !site && Math.sin(x * 0.27 + z * 0.16) + Math.cos(z * 0.46 - x * 0.11) > 1.11
  const y = site ? 0 : ridge ? 0.13 + Math.round(r * 4) * 0.136 : -0.045 + v * 0.06
  const palette = ridge ? hills : west && Math.sin(x * 0.35 - z * 0.17) + v > 0.37 ? sandy : grass
  add(cube, palette[Math.floor(rand(1) * 4)], x, (y - 0.68) / 2, z, 1.001, y + 0.68, 1.001)
  // The landing's wheel or beacon already occupies this bank.
  const landing = land.tiles[i - 1]
  if (landing && Math.round(landmarkX(landing)) === x) return
  if (lodges.has(i)) {
    house(add, x, z, lodges.get(i))
    return
  }
  if (site) {
    if (land.world) add(rock, '#a28d71', x, 0.17, z, 0.74, 0.58, 0.64, v * 3)
    return
  }
  if (
    near &&
    (((near.stop || near.bridge || i % 31 === 0) && i % 3 === 0) ||
      i === index(84, 48) ||
      i === index(72, 44))
  ) {
    lantern(add, x, z, y)
    return
  }
  if (ridge || r < 0.086) {
    add(
      rock,
      hills[Math.floor(4 * v)],
      x,
      y + 0.094,
      z,
      0.57 + v * 0.5,
      0.29 + v * 0.64,
      0.69 + v * 0.37,
      v * 3,
      0.25,
    )
    if (ridge && v > 0.39) add(pebble, '#bcada2', x - 0.29, y + 0.13, z + 0.3, 0.39, 0.48, 0.38, r)
  } else if (r < (west ? 0.235 : 0.435) && (!near || v < 0.42)) {
    pine(add, x, z, y, (near ? 0.57 : 0.85) + rand(8) * (near ? 0.28 : 0.91), rand(7))
  } else if (land.world) {
    // Non-water gaps in the navigation mesh always have a visible obstruction.
    if (west) {
      for (let j = 0; j < 5; j++) {
        const offset = (j - 2) * 0.136
        add(reed, '#69945b', x + offset, y + 0.32, z + v * 0.3, 0.067, 0.78, 0.074, 0, 0, -offset)
        add(
          reed,
          j % 2 ? '#d99a48' : '#955730',
          x + offset * 1.64,
          y + 0.74,
          z + v * 0.3,
          0.12,
          0.32,
          0.12,
          0,
          0,
          -offset,
        )
      }
    } else if (r < 0.7) pine(add, x, z, y, near ? 0.86 : 1.3, rand(7))
    else add(rock, hills[Math.floor(4 * v)], x, y + 0.25, z, 0.9, 0.82, 0.89, v * 3, 0.2)
  } else if (r < 0.68) {
    const px = x + 0.52 * v - 0.26,
      pz = z + rand(9) * 0.6 - 0.3
    for (let j = -1; j <= 1; j++)
      add(
        clump,
        west ? '#b9a553' : '#527d49',
        px + j * 0.08,
        y + 0.105,
        pz,
        0.071,
        0.2 + 0.29 * v,
        0.08,
        r,
        0.07,
        -j * 0.36,
      )
    if (v > 0.5)
      add(
        diamond,
        r < 0.45 ? '#fc8a52' : '#ffefac',
        px,
        y + 0.23 + 0.1 * v,
        pz,
        0.105,
        0.123,
        0.105,
      )
  }
}

export function visibleChunks(camera) {
  const f = new T.Frustum().setFromProjectionMatrix(
    new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
  )
  // Intersect the near/far range with the terrain slab. Only visit chunks near this view.
  const bounds = new T.Box3(),
    ray = new T.Raycaster(),
    point = new T.Vector3()
  for (const x of [-1, 1])
    for (const y of [-1, 1]) {
      ray.setFromCamera({ x, y }, camera)
      for (const level of [-1, 8]) {
        const t = (level - ray.ray.origin.y) / ray.ray.direction.y
        bounds.expandByPoint(ray.ray.at(Math.max(0, Math.min(camera.far, t)), point))
      }
    }
  const visible = new Set(),
    box = new T.Box3()
  for (
    let a = Math.max(0, Math.floor((bounds.min.x - 2) / size));
    a <= Math.min(width / size - 1, Math.floor((bounds.max.x + 1.25) / size));
    a++
  )
    for (
      let b = Math.max(0, Math.floor((bounds.min.z - 2) / size));
      b <= Math.min(height / size - 1, Math.floor((bounds.max.z + 1.25) / size));
      b++
    ) {
      box.min.set(a * size - 2, -1, b * size - 2)
      box.max.set((a + 1) * size + 1.5, 8, (b + 1) * size + 0.25)
      if (f.intersectsBox(box)) visible.add(a + ',' + b)
    }
  return visible
}

export class Stream {
  constructor(parent, land) {
    this.parent = parent
    this.land = land
    this.cache = new Map()
    this.built = 0
    this.reused = 0
    this.last = new T.Vector3()
    this.direction = new T.Vector3()
    this.previous = new T.Matrix4()
  }
  // The world mutates a shared reveal mask. Compare against each slot's last upload,
  // including off-camera slots that might be reused after the player pans back.
  invalidateFog(mask) {
    for (const slot of this.cache.values()) {
      if (slot.stale) continue
      for (let j = 0; j < slot.fog.length; j++) {
        if (mask[slot.origin + Math.floor(j / size) * width + (j % size)] === slot.fog[j]) continue
        slot.stale = true
        this.dirty = true
        break
      }
    }
  }
  invalidate(cells) {
    if (!cells.length) return
    this.dirty = true
    for (const { x, z } of cells) {
      // Shoreline decoration samples the cardinal neighbors across chunk seams.
      const slot = this.cache.get(chunk(x, z))
      if (slot) slot.stale = true
      if (x % size === 0 || x % size === size - 1) {
        const side = this.cache.get(chunk(x + (x % size ? 1 : -1), z))
        if (side) side.stale = true
      }
      if (z % size === 0 || z % size === size - 1) {
        const side = this.cache.get(chunk(x, z + (z % size ? 1 : -1)))
        if (side) side.stale = true
      }
    }
  }
  update(camera, focus) {
    if (
      this.previous.equals(camera.matrixWorld) &&
      this.projection?.equals(camera.projectionMatrix) &&
      !this.pending &&
      !this.dirty
    )
      return false
    this.dirty = false
    const visible = visibleChunks(camera)
    const delta = focus.clone().sub(this.last)
    if (this.visible && delta.length() > 0.002) this.direction.copy(delta).normalize()
    this.last.copy(focus)
    this.previous.copy(camera.matrixWorld)
    this.projection = camera.projectionMatrix.clone()
    const wanted = new Set(visible)
    const dx = Math.round(this.direction.x),
      dz = Math.round(this.direction.z)
    for (const key of visible) {
      const [a, b] = key.split(',').map(Number)
      if (inWorld((a + dx) * size, (b + dz) * size)) wanted.add(a + dx + ',' + (b + dz))
    }
    const budget = Math.max(14, Math.min(40, visible.size + 9), visible.size)
    const free = [...this.cache.keys()].filter((k) => !wanted.has(k))
    let changed =
      !this.visible ||
      this.visible.size !== visible.size ||
      [...visible].some((k) => !this.visible.has(k))
    for (const [key, s] of this.cache) s.group.visible = visible.has(key)
    let extra = 0
    this.pending = false
    for (const key of wanted) {
      const onScreen = visible.has(key)
      let slot = this.cache.get(key)
      if (slot && !slot.stale) continue
      if (!onScreen && (extra >= 1 || (!free.length && this.cache.size >= budget))) {
        if (free.length || this.cache.size < budget) this.pending = true
        continue
      }
      if (!onScreen) extra++
      if (!slot) {
        if (this.cache.size >= budget) {
          const retired = free.shift() ?? [...this.cache.keys()].find((k) => !visible.has(k))
          slot = this.cache.get(retired)
          this.cache.delete(retired)
          this.reused++
        } else {
          slot = new ChunkSlot(this.parent)
          this.built++
        }
        this.cache.set(key, slot)
      }
      if (onScreen) changed = true
      slot.fill(this.land, ...key.split(',').map(Number))
      slot.stale = false
      slot.group.visible = onScreen
    }
    this.visible = visible
    return changed
  }
  dispose() {
    for (const s of this.cache.values()) s.dispose()
    this.cache.clear()
  }
}
