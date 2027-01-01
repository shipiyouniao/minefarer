import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { traveler, oval, padded, material, joint, shape, cord, rim } from './traveler.mjs'

const leather = material('#804329'),
  gold = material('#ffc357', 0.45, 0.22),
  parchment = material('#ffdfa0')
const glass = material('#354563', 0.19),
  linen = material('#fff1d3'),
  boot = material('#4e2a20')
const flame = material('#fff4a1')
flame.emissive.set('#ffb52a')
const leatherBand = new T.CylinderGeometry(1, 1, 1, 32)
const coatColors = {
  lumi: '#1f774e',
  nia: '#d6441d',
  toma: '#707043',
  watch: '#255178',
  professions: '#765590',
}
const smooth = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.73,
  side: T.DoubleSide,
})

// Reduce tessellation on small fittings, keeping the profile and the face at full resolution.
const detailBall = new T.SphereGeometry(1, 10, 7)
function surface(m) {
  const g = m.geometry
  if (g instanceof RoundedBoxGeometry) {
    const { width, height, depth, radius } = g.parameters
    return new RoundedBoxGeometry(width, height, depth, 1, radius)
  }
  if (!g.attributes.color && g.type === 'SphereGeometry' && Math.max(...m.scale.toArray()) < 0.16)
    return detailBall
  if (g.type === 'TorusGeometry' && g.parameters.tubularSegments > 22) {
    const { radius, tube } = g.parameters
    const key = radius + ':' + tube
    if (!rings.has(key)) rings.set(key, new T.TorusGeometry(radius, tube, 6, 22))
    return rings.get(key)
  }
  return g
}
const rings = new Map()
/** Join solid pieces in their joint's frame. One color buffer preserves cloth shading. */
function bake(group) {
  group.updateWorldMatrix(true, true)
  const local = new T.Matrix4().copy(group.matrixWorld).invert()
  const pts = [],
    normals = [],
    colors = [],
    indices = []
  const p = new T.Vector3(),
    c = new T.Color(),
    tint = new T.Color()
  group.traverseVisible((m) => {
    if (!m.isMesh) return
    const geometry = surface(m)
    const { position, normal, color } = geometry.attributes
    const transform = new T.Matrix4().multiplyMatrices(local, m.matrixWorld)
    const nmat = new T.Matrix3().getNormalMatrix(transform)
    const first = pts.length / 3
    for (let j = 0; j < position.count; j++) {
      p.fromBufferAttribute(position, j).applyMatrix4(transform).toArray(pts, pts.length)
      p.fromBufferAttribute(normal, j).applyNormalMatrix(nmat).toArray(normals, normals.length)
      c.copy(m.material.color)
      if (color && m.material.vertexColors) c.multiply(tint.fromBufferAttribute(color, j))
      if (m.material.emissive) c.add(m.material.emissive)
      c.toArray(colors, colors.length)
    }
    const index = geometry.index
    for (let j = 0; j < (index?.count ?? position.count); j++)
      indices.push(first + (index ? index.getX(j) : j))
  })
  const mesh = new T.BufferGeometry()
  mesh.setIndex(indices)
  mesh.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
  mesh.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  mesh.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return mesh
}

/** Wrap the collar, leaving the front clasp and hands unobstructed. */
function scarf(body, cloth) {
  for (const s of [-1, 1]) {
    cord(
      body,
      cloth,
      0.054,
      [
        [0, 0.711, -0.241],
        [0.31 * s, 0.695, -0.07],
        [0.317 * s, 0.698, 0.181],
        [0.18 * s, 0.665, 0.346],
        [0, 0.635, 0.417],
      ],
      15,
    )
    const tail = joint(body, 0.073 * s, 0.531, 0.359)
    tail.rotation.z = s * 0.28
    padded(tail, cloth, 0, -0.004, 0, 0.094, 0.263, 0.055, 0.024)
    for (const k of [-1, 0, 1]) oval(tail, cloth, 0.029 * k, -0.137, 0, 0.013, 0.032, 0.022)
  }
}

/** The map stays in Lumi's left hand when the right hand waves or points. */
function guide(body, hand) {
  const map = joint(hand, -0.105, -0.16, 0.28)
  map.rotation.z = 0.43
  shape(map, leatherBand, parchment).scale.set(0.085, 0.43, 0.085)
  shape(map, leatherBand, leather).scale.set(0.091, 0.1, 0.091)
  oval(map, gold, 0, 0, 0.09, 0.036, 0.036, 0.012)
  for (const k of [-1, 1]) rim(map, linen, 0, 0.215 * k, 0, 0.065, 0.012).rotation.x = Math.PI / 2
  cord(
    map,
    leather,
    0.008,
    [
      [-0.059, 0.111, 0.062],
      [-0.014, 0.163, 0.084],
      [0.018, 0.133, 0.082],
      [0.04, 0.148, 0.077],
      [0.061, 0.109, 0.062],
    ],
    10,
  )
  const lamp = joint(body, 0.133, 0.386, 0.414)
  rim(lamp, gold, 0, 0.159, 0, 0.043, 0.012)
  oval(lamp, flame, 0, 0, 0, 0.081, 0.099, 0.081)
  for (const k of [-1, 1]) {
    oval(lamp, gold, 0, k * 0.094, 0, 0.101, 0.038, 0.101)
    for (const d of [-1, 1])
      padded(lamp, leather, 0.06 * k, 0, 0.06 * d, 0.013, 0.184, 0.013, 0.004)
  }
}

/** The rim follows the brow so lenses never hover off a moving hood. */
function goggles(head) {
  const strap = []
  for (let i = 0; i <= 24; i++) {
    const a = (i * Math.PI) / 12
    strap.push([0.43 * Math.sin(a), 0.229 + 0.092 * Math.cos(a), -0.05 + 0.372 * Math.cos(a)])
  }
  cord(head, boot, 0.041, strap)
  for (const k of [-1, 1]) {
    const lens = joint(head, 0.142 * k, 0.333, 0.357)
    lens.rotation.set(-0.66, k * 0.39, 0)
    oval(lens, leather, 0, 0, 0, 0.14, 0.135, 0.069)
    rim(lens, gold, 0, 0, 0.053, 0.101, 0.017)
    oval(lens, glass, 0, 0, 0.052, 0.097, 0.097, 0.034)
    oval(lens, linen, -0.031, 0.04, 0.081, 0.018, 0.013, 0.006)
    oval(head, leather, k * 0.294, -0.046, 0.239, 0.082, 0.214, 0.089).rotation.z = k * -0.19
  }
}

/** Work clothes use the traveler's face, shoes and hands with a choice of hair and headgear. */
function workwear(head, role, color) {
  const hat = material(color ?? '#995132')
  const hair =
    role === 'mel'
      ? material('#f7b53e')
      : role === 'fisher' || role === 'clockshop'
        ? material('#ddd5c9')
        : role === 'boatshop' || role === 'watch'
          ? material('#283650')
          : boot
  oval(head, hair, 0, 0.049, -0.049, 0.399, 0.398, 0.379)
  for (const k of [-1, 1]) {
    oval(head, hair, k * 0.318, -0.003, 0.134, 0.085, 0.219, 0.131).rotation.x = -0.29
    oval(head, hair, k * 0.156, 0.226, 0.274, 0.204, 0.084, 0.092).rotation.z = k * -0.43
    oval(head, hair, k * 0.203, -0.105, -0.221, 0.144, 0.217, 0.144).rotation.x = -0.51
  }
  if (role === 'mel') {
    for (const d of [-1, 1]) {
      oval(head, hair, 0.25 * d, -0.14, -0.26, 0.161, 0.416, 0.136)
      oval(head, gold, 0.28 * d, 0.318, 0.025, 0.068, 0.248, 0.067).rotation.z = -d * 0.45
    }
    oval(head, hat, 0.258, 0.229, 0.26, 0.097, 0.09, 0.084)
    return
  }
  if (role === 'inn' || role === 'fisher' || role === 'chat') {
    oval(head, hair, 0, 0.345, -0.237, 0.196, 0.186, 0.181)
    oval(head, hat, 0, 0.29, -0.197, 0.218, 0.05, 0.209)
    if (role === 'fisher') {
      for (const s of [-1, 1]) rim(head, leather, 0.14 * s, -0.02, 0.464, 0.123, 0.011)
      padded(head, gold, 0, 0, 0.465, 0.06, 0.017, 0.017, 0.008)
      for (const s of [-1, 1])
        cord(
          head,
          leather,
          0.01,
          [
            [s * 0.256, 0, 0.464],
            [s * 0.334, 0.021, 0.224],
            [s * 0.35, 0.03, 0.152],
          ],
          8,
        )
    }
    return
  }
  const miner = role === 'toma',
    guard = role === 'watch'
  const dome = miner
    ? material('#dc8f27')
    : guard
      ? material('#324360')
      : role === 'boatshop'
        ? material('#c2412e')
        : hat
  oval(head, dome, 0, 0.278, -0.019, 0.444, 0.228, 0.428)
  oval(head, miner || guard ? dome : boot, 0, 0.212, 0.101, 0.465, 0.044, 0.446)
  shape(head, leatherBand, miner ? leather : gold, 0, 0.267, 0).scale.set(
    0.447,
    miner ? 0.083 : 0.044,
    0.434,
  )
  if (miner) {
    oval(head, boot, 0, 0.316, 0.399, 0.126, 0.124, 0.083)
    rim(head, gold, 0, 0.316, 0.459, 0.1, 0.018)
    oval(head, flame, 0, 0.316, 0.465, 0.091, 0.09, 0.041)
  } else if (guard || role === 'missions') {
    oval(head, linen, 0.125, 0.477, 0.022, 0.053, 0.17, 0.092).rotation.z = -0.6
    padded(head, gold, 0, 0.319, 0.421, 0.103, 0.103, 0.025, 0.014).rotation.z = Math.PI / 4
  } else if (role === 'post' || role === 'mail') {
    padded(head, parchment, 0, 0.345, 0.397, 0.175, 0.111, 0.022, 0.012)
    cord(
      head,
      leather,
      0.008,
      [
        [-0.083, 0.384, 0.411],
        [0, 0.33, 0.411],
        [0.083, 0.384, 0.411],
      ],
      8,
    )
  } else if (role === 'kitchen') {
    for (const side of [-1, 0, 1]) oval(head, linen, side * 0.216, 0.423, 0, 0.206, 0.167, 0.337)
  } else if (role === 'forge') {
    for (const k of [-1, 1]) {
      oval(head, glass, 0.123 * k, 0.308, 0.403, 0.111, 0.097, 0.065)
      rim(head, gold, 0.123 * k, 0.308, 0.434, 0.09, 0.015)
    }
    oval(head, hair, 0, -0.263, 0.248, 0.266, 0.141, 0.133)
  } else if (role === 'boatshop') {
    for (const k of [-1, 1])
      oval(head, dome, 0.407, 0.24 + k * 0.046, -0.121, 0.049, 0.124, 0.065).rotation.z = k * 0.78
  } else {
    oval(head, gold, 0, 0.307, 0.426, 0.048, 0.048, 0.017)
  }
}

/** Dress the same joint hierarchy for animated neighbors and static, pickable world instances. */
function dress(role, color) {
  const rig = traveler(role, color)
  const { body, head, limbs } = rig
  if (role !== 'lumi' && role !== 'nia' && role !== 'professions') workwear(head, role, color)
  const wrap = role === 'toma' ? material('#a33121') : linen
  oval(body, wrap, 0, 0.736, 0.058, 0.287, 0.133, 0.239)
  scarf(body, wrap)
  if (role === 'lumi') guide(body, limbs[0].arm)
  if (role === 'nia') {
    goggles(head)
    const key = joint(limbs[0].arm, -0.093, -0.117, 0.291)
    key.rotation.z = 0.37
    padded(key, gold, 0, 0, 0, 0.062, 0.428, 0.057, 0.022)
    shape(
      key,
      new T.TorusGeometry(0.071, 0.026, 8, 20, Math.PI * 1.57),
      gold,
      0,
      0.218,
      0,
    ).rotation.z = 2.25
    padded(limbs[1].arm, material('#067573'), 0.046, -0.129, 0.159, 0.246, 0.351, 0.094, 0.025)
  }
  if (role === 'watch') {
    shape(body, leatherBand, leather, 0.383, 0.715, 0.306).scale.set(0.026, 1.43, 0.026)
    oval(body, gold, 0.383, 1.495, 0.306, 0.06, 0.117, 0.06)
    for (const k of [-1, 1]) oval(body, gold, k * 0.324, 0.606, 0.212, 0.126, 0.069, 0.139)
  }
  return rig
}

/** Batch each moving joint independently, sharing the player's gait and gesture timing. */
export function walkingActor(role, color = coatColors[role]) {
  const rig = dress(role, color)
  const { hero, body, head, eyes, limbs, cape, pack } = rig
  const joints = [head, ...eyes, ...limbs.flatMap(({ arm, leg }) => [arm, leg]), cape]
  if (pack) joints.push(pack)
  for (const group of [...joints, body]) {
    const keep = group.children.filter((c) => joints.includes(c))
    for (const child of keep) group.remove(child)
    const g = bake(group)
    group.clear()
    shape(group, g, smooth)
    if (keep.length) group.add(...keep)
  }
  return { root: hero, head, limbs, pose: rig.pose }
}

const poses = new Map()
/** A single indexed mesh per costume in the terrain pool retains the cell's pick ID. */
export function standingActor(role, color = coatColors[role], stance = 'stand') {
  const key = role + ':' + color + ':' + stance
  if (!poses.has(key)) {
    const rig = dress(role, color)
    rig.pose(0, 0, false, 0.26, true)
    if (stance === 'counter') {
      rig.cape.scale.set(0.87, 1, 0.67)
      for (const { arm, s } of rig.limbs) {
        arm.rotation.x = -0.82
        arm.position.x = s * 0.197
      }
    }
    if (stance === 'cart') {
      rig.cape.visible = false
      for (const { leg } of rig.limbs) leg.visible = false
    }
    poses.set(key, bake(rig.hero))
  }
  return poses.get(key)
}

/** Add a stationary cast member to either the overworld or the dungeon instance batch. */
export function placeActor(add, role, x, y, z, yaw = 0, color, stance = 'stand') {
  add(standingActor(role, color, stance), '#ffffff', x, y, z, 1, 1, 1, yaw, 0, 0, smooth)
}

/** The seated passenger's upper body is at the same scale as his platform appearance. */
export function rideCart(root) {
  shape(root, standingActor('toma', undefined, 'cart'), smooth, 0, -0.056, 0)
}
