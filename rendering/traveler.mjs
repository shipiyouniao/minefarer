import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export { oval, padded, material, joint, shape, cord, rim }
const tau = Math.PI * 2
// Reserve the dense sphere for the face. Small smooth fittings only span a few pixels.
const ball = new T.SphereGeometry(1, 32, 22)
const rounded = new T.SphereGeometry(1, 18, 12)
const button = new T.SphereGeometry(1, 12, 8)
function place(parent, obj, x = 0, y = 0, z = 0) {
  obj.position.set(x, y, z)
  parent.add(obj)
  return obj
}
function joint(parent, x, y, z) {
  return place(parent, new T.Group(), x, y, z)
}
function shape(parent, geometry, material, x, y, z) {
  return place(parent, new T.Mesh(geometry, material), x, y, z)
}
function oval(parent, mat, x, y, z, sx, sy, sz) {
  const o = shape(parent, Math.max(sx, sy, sz) <= 0.13 ? button : rounded, mat, x, y, z)
  o.scale.set(sx, sy, sz)
  return o
}
function padded(parent, m, x, y, z, w, h, d, r) {
  return shape(
    parent,
    new RoundedBoxGeometry(w, h, d, Math.max(w, h, d) > 0.24 ? 2 : 1, r),
    m,
    x,
    y,
    z,
  )
}
function cord(parent, m, r, points, segments = 32) {
  const path = new T.CatmullRomCurve3(points.map((x) => new T.Vector3(...x)))
  return shape(parent, new T.TubeGeometry(path, Math.ceil(segments * 0.65), r, 7), m)
}
function rim(parent, m, x, y, z, size, thickness) {
  return shape(parent, new T.TorusGeometry(size, thickness, 7, 24), m, x, y, z)
}
function material(color, roughness = 0.77, metalness = 0) {
  return new T.MeshStandardMaterial({ color, roughness, metalness })
}

// Loft through cloth cross sections. Shared vertices at the seam keep the lighting continuous.
function cloth(parent, sections, crossSection, closed, dye) {
  const n = dye ? 36 : 64,
    density = dye ? 2 : 4,
    rows = (sections.length - 1) * density
  const count = closed ? n : n + 1
  const positions = [],
    colors = [],
    indices = []
  for (let row = 0; row <= rows; row++) {
    const k = Math.min(Math.floor(row / density), sections.length - 2),
      u = row / density - k
    const a = sections[Math.max(0, k - 1)],
      b = sections[k],
      c = sections[k + 1],
      d = sections[Math.min(k + 2, sections.length - 1)]
    const profile = b.slice(1).map((v, i) => {
      const p = a[i + 1],
        q = c[i + 1],
        r = d[i + 1]
      return v + u * 0.5 * (q - p + u * (2 * p - 5 * v + 4 * q - r + u * (3 * (v - q) + r - p)))
    })
    const base = new T.Color(b[0]).lerp(new T.Color(c[0]), u)
    // Preserve the lightness of the folds and the deep lining when dyeing another coat.
    if (dye) {
      const value = base.b
      base.copy(dye).multiplyScalar(value / 0.68)
      base.lerp(new T.Color(0.94, 1, 0.97), Math.max(0, value - 0.67) * 0.42)
    }
    for (let i = 0; i < count; i++) {
      const [x, y, z, light] = crossSection(i / n, ...profile)
      positions.push(x, y, z)
      colors.push(base.r * light, base.g * light, base.b * light)
      if (row < rows && i < n) {
        const l = row * count + i,
          h = row * count + ((i + 1) % count)
        indices.push(l, h, l + count, h, h + count, l + count)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return shape(
    parent,
    geo,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, side: T.DoubleSide }),
  )
}

// Soft shadows along the edges of the collar, sleeves and tunic.
function shadeFromAbove(mesh, amount) {
  const geometry = mesh.geometry.clone()
  const pos = geometry.getAttribute('position')
  const colors = []
  for (let i = 0; i < pos.count; i++) {
    const v = amount * T.MathUtils.smoothstep(pos.getY(i), -0.12, 0.84)
    colors.push(1 - 0.73 * v, 1 - 0.84 * v, 1 - 0.94 * v)
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  mesh.geometry = geometry
  mesh.material = mesh.material.clone()
  mesh.material.vertexColors = true
}

function hood(head, dye) {
  // Lining, rolled lip and crown are a single surface. The peak leans back to the left.
  cloth(
    head,
    [
      ['#13173c', 0.195, 0.18, -0.002, 0.04, 0, 0.15],
      ['#0a1133', 0.336, 0.32, 0.012, 0.103, 0, 0.39],
      ['#101e52', 0.37, 0.35, 0.012, 0.204, 0, 0.76],
      ['#1a3185', 0.393, 0.367, 0.002, 0.322, 0, 0.98],
      ['#2343bd', 0.408, 0.379, 0.001, 0.383, 0, 1],
      ['#3859df', 0.426, 0.395, 0, 0.407, 0, 1],
      ['#4566eb', 0.444, 0.411, 0, 0.405, 0, 1],
      ['#3959e4', 0.473, 0.442, 0, 0.355, 0, 0.96],
      ['#3254dd', 0.502, 0.472, 0.013, 0.21, 0, 0.78],
      ['#2e50d8', 0.496, 0.48, 0.035, 0.034, 0, 0.49],
      ['#2a4bce', 0.453, 0.45, 0.089, -0.15, -0.008, 0.27],
      ['#2d4fd6', 0.354, 0.368, 0.187, -0.306, -0.026, 0.19],
      ['#3756dc', 0.228, 0.242, 0.331, -0.441, -0.065, 0.11],
      ['#3e5ee3', 0.143, 0.156, 0.423, -0.527, -0.122, 0.05],
      ['#4262e5', 0.092, 0.098, 0.463, -0.608, -0.162, 0],
      ['#3957d0', 0.063, 0.066, 0.458, -0.665, -0.184, 0],
      ['#3052c8', 0.034, 0.034, 0.444, -0.693, -0.193, 0],
      ['#2a42aa', 0, 0, 0.435, -0.701, -0.196, 0],
    ],
    (u, w, h, y, z, x, t) => {
      const a = u * tau,
        s = Math.sin(a),
        c = Math.cos(a)
      const fold = Math.sin(5 * a + 0.8 * z) * 0.012 * (1 - t)
      return [
        x + w * s * (1 - 0.23 * t * c + fold),
        y + h * (c + 0.143 * t * Math.cos(2 * a) + 0.043 * t * Math.cos(3 * a)),
        z + t * (0.014 * c - 0.035 * Math.cos(2 * a)),
        0.85 + 0.15 * c + 0.043 * Math.sin(5 * a + 0.8 * z),
      ]
    },
    true,
    dye,
  )
}

function face(head) {
  const geo = ball.clone()
  const pos = geo.getAttribute('position')
  const tint = []
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i),
      y = pos.getY(i)
    const ao = T.MathUtils.smoothstep(z - 0.35 * Math.max(y, 0), -0.04, 0.77)
    tint.push(...new T.Color('#895f42').lerp(new T.Color('#fff2d6'), ao).toArray())
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(tint, 3))
  const cheeks = shape(
    head,
    geo,
    new T.MeshStandardMaterial({ roughness: 0.89, vertexColors: true }),
    0,
    -0.008,
    0.128,
  )
  cheeks.scale.set(0.343, 0.333, 0.335)
  const pupil = material('#11132e', 0.29)
  const glint = new T.MeshBasicMaterial({ color: '#fff7e1' })
  const reflection = material('#545084', 0.33)
  return [-1, 1].map((side) => {
    const eye = joint(head, side * 0.136, -0.02, 0.431)
    eye.rotation.y = side * 0.395
    oval(eye, pupil, 0, 0, 0, 0.051, 0.098, 0.028)
    oval(eye, glint, -0.011, 0.051, 0.023, 0.012, 0.013, 0.006)
    oval(eye, reflection, 0.009, -0.067, 0.019, 0.014, 0.006, 0.003)
    return eye
  })
}

function mantle(body, dye) {
  const drape = joint(body, 0, 0.693, 0.043)
  // The slit opens progressively, with a folded hem and darker cloth inside.
  cloth(
    drape,
    [
      ['#18286e', 0.184, 0.19, 0.033, 0.02, 0],
      ['#2b4dc8', 0.265, 0.258, 0.009, 0.06, 0.14],
      ['#3558e1', 0.369, 0.296, -0.069, 0.14, 0.25],
      ['#3155d9', 0.422, 0.37, -0.192, 0.29, 0.49],
      ['#294ac9', 0.465, 0.386, -0.36, 0.54, 0.8],
      ['#395bdf', 0.53, 0.48, -0.448, 1.025, 1],
      ['#476df0', 0.53, 0.48, -0.459, 1.04, 1],
      ['#203fa8', 0.51, 0.47, -0.466, 1.042, 1],
      ['#14276b', 0.487, 0.449, -0.438, 1.02, 1],
      ['#12215b', 0.368, 0.3, -0.208, 0.38, 0.4],
      ['#101c52', 0.212, 0.215, -0.006, 0.05, 0],
    ],
    (u, w, d, y, opening, t) => {
      const a = opening + (tau - 2 * opening) * u
      const fold = Math.cos(a * 6 + 0.4 * t)
      const r = 1 + t * (0.076 * fold + 0.025 * Math.cos(a * 10))
      return [
        Math.sin(a) * w * r,
        y + t * (0.027 * Math.sin(a * 5) + 0.036 * Math.cos(a)),
        Math.cos(a) * d * r - 0.042 * t,
        0.83 + 0.17 * fold * t,
      ]
    },
    false,
    dye,
  )
  return drape
}

function backpack(body, hide, edge, brass) {
  const bag = joint(body, 0, 0.5, -0.335)
  const saddle = material('#ad5b28'),
    linen = material('#e8c998')
  padded(bag, hide, 0, -0.04, 0, 0.535, 0.398, 0.275, 0.085)
  padded(bag, edge, 0, -0.058, -0.12, 0.48, 0.306, 0.116, 0.054)
  padded(bag, saddle, 0, -0.06, -0.137, 0.451, 0.282, 0.115, 0.046)
  padded(bag, hide, 0, 0.02, -0.19, 0.45, 0.142, 0.053, 0.026).rotation.x = -0.1
  padded(bag, edge, 0, -0.052, -0.22, 0.079, 0.159, 0.03, 0.014)
  oval(bag, brass, 0, -0.082, -0.24, 0.03, 0.03, 0.016)
  for (const side of [-1, 1]) {
    padded(bag, saddle, side * 0.256, -0.072, 0, 0.095, 0.223, 0.203, 0.038)
    padded(bag, hide, side * 0.267, 0.002, 0, 0.097, 0.097, 0.214, 0.032)
    oval(bag, brass, side * 0.314, -0.008, 0, 0.012, 0.024, 0.024)
  }
  const mat = joint(bag, 0, 0.155, -0.048)
  shape(mat, new T.CylinderGeometry(0.116, 0.116, 0.633, 40), linen).rotation.z = Math.PI / 2
  for (const side of [-1, 1]) {
    oval(mat, linen, side * 0.312, 0, 0, 0.034, 0.115, 0.115)
    const curl = []
    for (let j = 0; j <= 50; j++) {
      const a = j * 0.226,
        r = 0.01 + j * 0.00175
      curl.push([side * 0.337, r * Math.sin(a), r * Math.cos(a)])
    }
    cord(mat, material('#ffe3b3'), 0.022, curl, 68)
    shape(
      mat,
      new T.CylinderGeometry(0.125, 0.125, 0.065, 36),
      hide,
      side * 0.178,
      0,
      0,
    ).rotation.z = Math.PI / 2
    padded(mat, brass, side * 0.178, -0.033, -0.121, 0.084, 0.059, 0.025, 0.011)
    padded(mat, edge, side * 0.178, -0.033, -0.136, 0.05, 0.028, 0.008, 0.004)
  }
  return bag
}

// Same articulated figure for the board and the close-up, with +Z as forward.
export function traveler(role = 'player', color = '#3355d9') {
  const player = role === 'player'
  const dye = player ? null : new T.Color(color)
  const packed = player || role === 'lumi' || role === 'nia'
  const hero = new T.Group(),
    body = joint(hero, 0, 0, 0)
  const cream = material('#ffe9c4'),
    fabric = material(color),
    shadow = material(dye ? dye.clone().multiplyScalar(0.36) : '#1b348e')
  const brass = material('#ffbd4b', 0.32, 0.28),
    bronze = material('#a35a1e', 0.42, 0.32)
  const hide = material('#8f461f', 0.56),
    edge = material('#542716', 0.65),
    boot = material('#994b22', 0.43)
  const head = joint(body, 0, 1.079, 0)
  if (packed || role === 'professions') hood(head, dye)
  const eyes = face(head)
  shadeFromAbove(oval(body, cream, 0, 0.415, 0.044, 0.247, 0.268, 0.217), 0.9)
  const cape = mantle(body, dye)
  const pack = packed ? backpack(body, hide, edge, brass) : null
  const limbs = [-1, 1].map((s) => {
    const leg = joint(body, s * 0.125, 0.309, 0)
    leg.rotation.z = s * 0.12
    shadeFromAbove(oval(leg, cream, 0, -0.096, 0, 0.117, 0.151, 0.116), 0.64)
    const shoe = joint(leg, 0, -0.215, 0.028)
    shoe.rotation.y = s * 0.19
    oval(shoe, edge, 0, -0.046, 0.017, 0.125, 0.049, 0.17)
    oval(shoe, boot, 0, -0.005, 0.018, 0.133, 0.092, 0.176)
    rim(shoe, hide, 0, 0.054, -0.019, 0.108, 0.017).rotation.x = Math.PI / 2
    const arm = joint(body, s * 0.229, 0.63, 0.085)
    oval(arm, cream, s * 0.048, -0.127, 0.139, 0.096, 0.139, 0.105).rotation.z = s * 0.48
    // The outer shoulder folds over the top of the arm. Leave the mitten free to swing.
    const sleeve = joint(body, s * 0.268, 0.589, 0.16)
    sleeve.rotation.z = s * 0.48
    shadeFromAbove(oval(sleeve, fabric, 0, 0, 0, 0.132, 0.134, 0.149), 0.76)
    if (packed) {
      const strap = [
        [s * 0.198, 0.696, -0.238],
        [s * 0.22, 0.725, 0.044],
        [s * 0.199, 0.641, 0.29],
        [s * 0.204, 0.546, 0.317],
        [s * 0.232, 0.44, 0.243],
        [s * 0.293, 0.394, 0.034],
        [s * 0.235, 0.41, -0.189],
      ]
      cord(body, edge, 0.04, strap)
      cord(
        body,
        hide,
        0.035,
        strap.map(([x, y, z]) => [x, y + 0.004, z + 0.011]),
      )
      const buckle = joint(body, s * 0.201, 0.578, 0.37)
      buckle.rotation.set(-0.26, s * 0.35, -s * 0.19)
      padded(buckle, brass, 0, 0, 0, 0.106, 0.075, 0.032, 0.013)
      padded(buckle, hide, 0, 0, 0.014, 0.068, 0.04, 0.018, 0.008)
    }
    oval(arm, cream, s * 0.004, -0.17, 0.246, 0.11, 0.101, 0.109)
    oval(arm, cream, -s * 0.059, -0.153, 0.288, 0.047, 0.044, 0.052)
    const collar = [
      [s * 0.27, 0.692, -0.024],
      [s * 0.307, 0.697, 0.14],
      [s * 0.19, 0.695, 0.274],
      [s * 0.033, 0.658, 0.33],
    ]
    cord(body, shadow, 0.047, collar)
    cord(
      body,
      fabric,
      0.043,
      collar.map(([x, y, z]) => [x, y + 0.014, z + 0.012]),
    )
    return { leg, arm, s }
  })
  oval(body, bronze, 0, 0.653, 0.353, 0.067, 0.067, 0.032)
  rim(body, brass, 0, 0.653, 0.377, 0.052, 0.009)
  oval(body, brass, 0, 0.653, 0.376, 0.048, 0.048, 0.026)
  function pose(now, speed, moving, tilt, reduced, climbing = false, cue = null) {
    const t = reduced ? 0 : now * 0.001
    body.position.y = moving ? 0.044 * Math.abs(speed) : 0.0045 * Math.sin(t * 2.8)
    body.rotation.z = moving ? 0.043 * speed : 0
    head.rotation.x = -tilt + 0.02 * Math.sin(t * 2.8)
    head.rotation.y = moving ? -0.055 * speed : 0.068 * Math.sin(t * 1.3)
    head.rotation.z = moving ? -0.03 * speed : 0.025 * Math.sin(t * 1.7)
    const blink = reduced ? 1 : Math.min(1, Math.abs((t % 4.6) - 3.6) * 12 + 0.06)
    for (const eye of eyes) eye.scale.y = blink
    cape.rotation.x = moving ? 0.135 + 0.07 * Math.abs(speed) : 0.014 + 0.016 * Math.sin(t * 2.8)
    if (pack) pack.rotation.x = moving ? 0.09 * Math.abs(speed) : 0
    for (const { leg, arm, s } of limbs) {
      leg.rotation.x = -s * 0.58 * speed
      leg.position.y = 0.309 + Math.max(0, s * speed) * 0.029
      arm.rotation.x = climbing ? -2.09 + s * 0.54 * speed : s * 0.226 * speed
      if (climbing) leg.position.y += 0.11 + speed * s * 0.09
    }
    if (cue && !reduced && !moving) {
      const phase = Math.min(1, Math.max(0, (now - cue.start) / 970))
      const lift = Math.sin(phase * Math.PI)
      const speak = cue.cast === role
      const gesture = speak ? cue.gesture : 'listen'
      const hold = Math.sin((Math.min(1, phase * 2.4, (1 - phase) * 3.2) * Math.PI) / 2)
      head.rotation.y += lift * (speak ? 0.27 : -0.42)
      if (gesture === 'inspect') {
        head.rotation.x += hold * 0.52
        body.position.y -= hold * 0.081
      } else if (gesture === 'startle') {
        const jolt = Math.sin(Math.min(1, phase * 2.7) * Math.PI)
        head.rotation.x -= jolt * 0.34
        body.position.y += jolt * 0.081
      } else if (gesture === 'listen') {
        head.rotation.z += hold * 0.16
      } else if (gesture === 'sigh') {
        body.position.y -= lift * 0.08
        head.rotation.x += lift * 0.28
      } else if (gesture === 'raise') {
        head.rotation.x -= hold * 0.42
      } else if (gesture === 'decline') {
        head.rotation.y += lift * Math.sin(phase * 16) * 0.48
      }
      head.rotation.x +=
        gesture === 'wake'
          ? 0.78 * (1 - phase)
          : lift * (gesture === 'nod' ? 0.39 : gesture === 'point' ? -0.17 : 0.15)
      body.rotation.z += lift * (gesture === 'steady' ? -0.13 : 0.065)
      body.position.y -= gesture === 'wake' ? 0.234 * (1 - phase) : 0
      for (const { arm, s } of limbs) {
        if (gesture === 'brace') arm.rotation.x -= hold * (s === 1 ? 1.8 : 1.36)
        else if (gesture === 'inspect') arm.rotation.x -= hold * (s === 1 ? 1.12 : 0.92)
        else if (gesture === 'raise') arm.rotation.x -= hold * 2.34
        else if (gesture === 'startle') arm.rotation.x -= lift * 0.82
        else if (gesture === 'decline' && s === 1) arm.rotation.x -= hold * 1.61
        else if (gesture === 'offer') arm.rotation.x -= hold * 1.52
        else if (s === 1 && gesture === 'point') arm.rotation.x -= lift * 1.95
        else if (s === 1 && gesture === 'greet')
          arm.rotation.x -= lift * (2.45 + 0.41 * Math.sin(phase * 19))
        else if (s === -1 && gesture === 'wake') arm.rotation.x -= lift * 1.32
      }
    }
  }
  if (!player) return { hero, body, head, eyes, limbs, cape, pack, pose }
  // A sheathed blade and shoulder guards move with the traveler. Their meshes are built once.
  const blade = joint(body, -0.343, 0.484, -0.115)
  blade.rotation.set(-0.57, 0, 0.38)
  padded(blade, edge, 0, -0.036, 0, 0.106, 0.5, 0.083, 0.025)
  padded(blade, brass, 0, 0.208, 0, 0.192, 0.05, 0.115, 0.02)
  padded(blade, hide, 0, 0.32, 0, 0.066, 0.192, 0.063, 0.02)
  padded(blade, brass, 0, 0.425, 0, 0.089, 0.062, 0.087, 0.02)
  const guards = [-1, 1].map((side) => {
    const cap = joint(body, 0.325 * side, 0.613, 0.165)
    oval(cap, bronze, 0, 0, 0, 0.129, 0.112, 0.182)
    oval(cap, brass, 0, -0.034, 0.012, 0.138, 0.061, 0.183)
    return cap
  })
  function equip(ids) {
    blade.visible = ids.includes('paring') || ids.includes('knife') || ids.includes('sabre')
    blade.scale.y = ids.includes('sabre') ? 1.24 : ids.includes('paring') ? 0.71 : 0.87
    for (const cap of guards) cap.visible = ids.includes('coat') || ids.includes('mail')
    boot.color.set(
      ids.includes('waders') ? '#0b6274' : ids.includes('shoes') ? '#6e3822' : '#994b22',
    )
  }
  equip([])
  return { hero, pose, equip }
}
