import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const box = new RoundedBoxGeometry(1, 1, 1, 2, 0.135),
  ball = new T.SphereGeometry(0.5, 18, 12),
  barrel = new T.CylinderGeometry(0.5, 0.5, 1, 18),
  spike = new T.ConeGeometry(0.5, 1, 9),
  gem = new T.OctahedronGeometry(0.5),
  torus = new T.TorusGeometry(0.45, 0.054, 8, 28)
const gold = '#efab39',
  ivory = '#ffe7b2',
  dark = '#1b203a',
  iron = '#405482',
  ice = '#a2f7ff',
  copper = '#8d4420',
  wave = '#117486',
  violet = '#7047d2',
  pearl = '#e6ebf7',
  jade = '#2eeab8'
const paint = new Map()
function coat(color, lit) {
  const key = color + lit
  if (!paint.has(key))
    paint.set(
      key,
      lit
        ? new T.MeshBasicMaterial({ color })
        : new T.MeshStandardMaterial({ color, roughness: 0.38, metalness: 0.26 }),
    )
  return paint.get(key)
}

/** Articulated miniatures share a silhouette and materials with each guardian's portrait. */
export function guardian(kind, phase) {
  const root = new T.Group(),
    figure = new T.Group(),
    joints = [],
    orbits = []
  root.add(figure)
  let parent = figure
  const side = [-1, 1],
    dusk = kind === 'mirror' && phase === 'dusk'
  const alloy = dusk ? pearl : gold,
    glow = dusk
      ? ice
      : kind === 'matrix'
        ? jade
        : kind === 'brood'
          ? '#6ee1ff'
          : kind === 'mirror'
            ? '#ffe177'
            : ice
  function piece(shape, color, x, y, z, w, h, d, tilt = 0, lit = false) {
    const part = new T.Mesh(shape, coat(color, lit))
    part.position.set(x, y, z)
    part.scale.set(w, h, d)
    part.rotation.z = tilt
    part.castShadow = !lit
    parent.add(part)
    return part
  }
  function joint(x, y, z, axis, sign, build) {
    const prev = parent,
      group = new T.Group()
    parent.add(group)
    group.position.set(x, y, z)
    parent = group
    build()
    parent = prev
    joints.push({ group, axis, sign })
  }
  function disc(color, x, y, z, d) {
    const p = piece(barrel, color, x, y, z, d, 0.082, d)
    p.rotation.x = Math.PI / 2
    return p
  }
  function orb(x, y, z, size, col = glow) {
    piece(ball, alloy, x, y, z, size, size, size)
    piece(gem, col, x, y, z + size * 0.22, size * 0.7, size * 0.83, size * 0.74, 0, true)
  }
  function ring(col, x, y, z, size, spin = 0) {
    const p = piece(torus, col, x, y, z, size, size, size)
    if (spin) orbits.push({ p, spin })
    return p
  }
  function eyes(y, z, space = 0.102, color = glow) {
    for (const s of side) piece(ball, color, s * space, y, z, 0.067, 0.103, 0.039, 0, true)
  }
  function legs() {
    for (const s of side) {
      piece(ball, iron, s * 0.186, 0.322, 0, 0.241, 0.427, 0.299, s * 0.15)
      piece(box, dark, s * 0.218, 0.112, 0.072, 0.323, 0.21, 0.447)
      piece(box, alloy, s * 0.218, 0.209, 0.079, 0.296, 0.116, 0.364)
      orb(s * 0.22, 0.313, 0.125, 0.164)
    }
  }
  function visor(y, armor) {
    piece(ball, armor, 0, y, 0, 0.581, 0.53, 0.52)
    piece(ball, dark, 0, y - 0.01, 0.117, 0.51, 0.388, 0.383)
    piece(box, alloy, 0, y + 0.116, 0.207, 0.51, 0.052, 0.171)
    eyes(y, 0.309)
  }
  if (kind === 'brood') {
    piece(ball, '#28368e', 0, 0.72, -0.22, 0.942, 0.933, 0.889)
    ring(gold, 0, 0.718, -0.22, 0.91).rotation.x = 0.69
    for (let i = 0; i < 5; i++)
      piece(
        ball,
        gold,
        0.415 * Math.sin(i * 1.257),
        0.715 + 0.415 * Math.cos(i * 1.257),
        -0.053,
        0.104,
        0.104,
        0.126,
      )
    piece(ball, ivory, 0, 0.562, 0.218, 0.699, 0.57, 0.52)
    for (const s of side) {
      for (let j = 0; j < 4; j++) {
        joint(s * 0.219, 0.545, 0.35 - j * 0.218, 'x', s * (j % 2 ? 1 : -1), () => {
          piece(ball, '#302971', s * 0.174, 0.054, 0, 0.421, 0.18, 0.176, s * 0.32)
          piece(ball, gold, s * 0.36, 0.104, 0, 0.172, 0.168, 0.169)
          piece(ball, '#3446a5', s * 0.407, -0.088, 0, 0.164, 0.475, 0.19, s * 0.28)
          piece(spike, gold, s * 0.416, -0.349, 0, 0.107, 0.334, 0.12, Math.PI - s * 0.4)
        })
      }
      piece(ball, dark, s * 0.124, 0.608, 0.445, 0.211, 0.217, 0.123)
      piece(ball, ice, s * 0.129, 0.628, 0.495, 0.092, 0.11, 0.055, 0, true)
      piece(spike, gold, s * 0.108, 0.384, 0.44, 0.104, 0.234, 0.106, Math.PI - s * 0.38)
      piece(spike, gold, s * 0.146, 0.881, 0.31, 0.14, 0.357, 0.103, -s * 0.374)
    }
    orb(0, 0.825, 0.348, 0.174)
  } else if (kind === 'keelcrab') {
    piece(ball, '#158391', 0, 0.538, 0, 1.073, 0.812, 0.974)
    piece(ball, ivory, 0, 0.377, 0.258, 0.946, 0.528, 0.649)
    for (const s of side) {
      piece(ball, gold, s * 0.237, 0.712, 0.344, 0.229, 0.244, 0.214)
      piece(ball, dark, s * 0.237, 0.735, 0.406, 0.17, 0.187, 0.156)
      piece(ball, '#fffefa', s * 0.211, 0.766, 0.47, 0.047, 0.047, 0.042, 0, true)
      for (let i = 0; i < 3; i++)
        piece(
          ball,
          wave,
          s * (0.45 + i * 0.049),
          0.238,
          0.194 - i * 0.216,
          0.346,
          0.493,
          0.188,
          s * 0.79,
        )
      joint(s * 0.44, 0.429, 0.226, 'z', s, () => {
        piece(ball, wave, s * 0.162, 0.023, 0.17, 0.524, 0.488, 0.518)
        for (const k of side)
          piece(ball, ivory, s * 0.091, 0.04 + 0.088 * k, 0.367, 0.34, 0.187, 0.231, k * s * 0.45)
        piece(ball, gold, s * 0.267, 0.211, 0.203, 0.119, 0.128, 0.16)
      })
      piece(barrel, copper, s * 0.418, 1, -0.205, 0.079, 0.637, 0.088, s * 0.162)
      piece(ball, gold, s * 0.463, 1.306, -0.206, 0.14, 0.14, 0.139)
    }
    piece(box, '#6a3b26', 0, 1.055, -0.205, 0.904, 0.37, 0.126)
    for (let i = -2; i <= 2; i++)
      piece(box, i % 2 ? '#b67932' : wave, i * 0.151, 1.054, -0.125, 0.137, 0.244, 0.07)
    piece(barrel, gold, 0.48, 1.019, -0.051, 0.174, 0.23, 0.178)
  } else if (kind === 'matrix') {
    for (let i = 0; i < 3; i++) {
      const wheel = ring(
        i === 1 ? wave : gold,
        0,
        0.845,
        0,
        1.165 - i * 0.17,
        (i % 2 ? 1 : -1) * (0.45 + i * 0.23),
      )
      wheel.rotation.y = 0.32 * i
    }
    piece(gem, '#084d50', 0, 0.842, 0, 0.919, 1.19, 0.902)
    piece(gem, gold, 0, 0.842, 0.214, 0.672, 0.883, 0.624)
    piece(gem, jade, 0, 0.842, 0.31, 0.432, 0.603, 0.54, 0, true)
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4
      piece(gem, gold, 0.59 * Math.sin(a), 0.845 + 0.59 * Math.cos(a), 0, 0.186, 0.26, 0.18, -a)
      piece(gem, wave, 0.59 * Math.sin(a), 0.845 + 0.59 * Math.cos(a), 0.068, 0.12, 0.171, 0.16, -a)
    }
    for (const s of side)
      joint(s * 0.485, 0.46, 0.18, 'z', s, () => {
        piece(box, wave, 0, 0, 0, 0.326, 0.295, 0.26, -s * 0.512)
        orb(0, 0.03, 0.108, 0.219)
      })
    piece(gem, jade, 0, 0.175, 0, 0.235, 0.311, 0.225, 0, true)
  } else if (kind === 'clock') {
    const night = '#252365'
    piece(spike, night, 0, 0.63, 0, 0.89, 1.168, 0.73)
    piece(ball, night, 0, 1.185, 0, 0.585, 0.54, 0.531)
    piece(spike, night, 0, 1.422, 0, 0.519, 0.435, 0.531)
    piece(ball, dark, 0, 1.178, 0.21, 0.472, 0.315, 0.255)
    eyes(1.186, 0.34)
    orb(0, 1.433, 0.159, 0.112, gold)
    disc(gold, 0, 0.625, 0.251, 0.691)
    disc(ivory, 0, 0.625, 0.296, 0.586)
    ring(copper, 0, 0.625, 0.348, 0.541)
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6
      piece(
        box,
        dark,
        0.21 * Math.sin(a),
        0.625 + 0.21 * Math.cos(a),
        0.357,
        0.023,
        0.066,
        0.031,
        -a,
      )
    }
    for (const s of side) {
      joint(0.243 * s, 1.056, 0, 'z', s, () => {
        piece(spike, night, 0.154 * s, -0.26, -0.074, 0.298, 0.802, 0.528, s * 0.408)
        piece(ball, gold, 0, 0, 0, 0.184, 0.18, 0.267)
      })
      const hand = piece(box, gold, 0, 0.627, 0.378, s > 0 ? 0.451 : 0.284, 0.033, 0.041, s * 0.85)
      orbits.push({ p: hand, spin: s * (s > 0 ? 0.74 : 1.39) })
    }
    piece(gem, '#1b91ff', 0, 0.63, 0.411, 0.151, 0.208, 0.131, 0, true)
    piece(gem, gold, 0, 0.125, 0, 0.16, 0.229, 0.135)
  } else if (kind === 'tide') {
    for (let i = 0; i < 4; i++) {
      const curl = ring(
        i % 2 ? wave : '#83e3e8',
        0,
        0.16 + i * 0.105,
        0,
        0.337 + i * 0.099,
        i % 2 ? 1 : -1,
      )
      curl.rotation.x = Math.PI * 0.46
    }
    piece(ball, wave, 0, 0.864, 0, 0.912, 0.895, 0.823)
    ring(gold, 0, 0.876, 0.298, 0.516)
    orb(0, 0.877, 0.372, 0.337)
    piece(spike, ivory, 0.027, 1.399, 0, 0.288, 0.45, 0.326, -0.41)
    for (const s of side) {
      joint(0.413 * s, 0.936, 0, 'z', s, () => {
        piece(ball, gold, 0.056 * s, 0, 0, 0.381, 0.414, 0.413)
        piece(ball, wave, 0.16 * s, -0.179, 0, 0.363, 0.477, 0.392, s * 0.56)
        ring('#5cd6e2', 0.24 * s, -0.48, 0.158, 0.461, s * 1.32)
        piece(gem, ice, s * 0.24, -0.501, 0.172, 0.197, 0.249, 0.179, 0, true)
      })
    }
  } else {
    const chest = kind === 'bastion' ? ivory : kind === 'echo' ? '#b37924' : dusk ? iron : pearl
    legs()
    piece(ball, chest, 0, 0.701, 0, 0.813, 0.692, 0.666)
    piece(barrel, alloy, 0, 0.485, 0, 0.695, 0.109, 0.69)
    orb(0, 0.723, 0.306, 0.324)
    visor(1.101, chest)
    for (const s of side) {
      joint(s * 0.364, 0.864, 0, 'x', s, () => {
        piece(ball, iron, 0.089 * s, -0.137, 0, 0.269, 0.557, 0.328, s * 0.24)
        piece(ball, chest, 0.095 * s, 0.013, 0, 0.416, 0.41, 0.428)
        piece(ball, gold, 0.095 * s, 0.025, 0.18, 0.132, 0.13, 0.103)
        if (kind === 'magnetic') {
          const c = s > 0 ? '#ee4132' : '#2685d8'
          piece(box, c, s * 0.187, -0.34, 0.141, 0.318, 0.159, 0.203)
          for (const k of side) {
            piece(box, c, 0.187 * s + k * 0.125, -0.34, 0.278, 0.096, 0.154, 0.29)
            piece(box, pearl, 0.187 * s + k * 0.125, -0.34, 0.445, 0.101, 0.16, 0.084)
          }
        } else if (kind === 'mirror' && s < 0) {
          disc(alloy, -0.152, -0.202, 0.211, 0.667)
          disc(dusk ? '#2863b1' : '#ff7f18', -0.152, -0.202, 0.257, 0.551)
          orb(-0.154, -0.202, 0.317, 0.194)
        } else {
          piece(ball, kind === 'echo' ? gold : iron, 0.185 * s, -0.337, 0.149, 0.36, 0.38, 0.34)
          if (kind === 'mirror') {
            piece(barrel, copper, 0.21, -0.233, 0.309, 0.064, 0.67, 0.064)
            piece(gem, alloy, 0.211, 0.146, 0.302, 0.234, 0.294, 0.214)
          }
        }
      })
      if (kind === 'bastion') {
        piece(barrel, alloy, s * 0.434, 1.09, 0, 0.349, 0.363, 0.349)
        for (let k = 0; k < 5; k++)
          piece(
            box,
            ivory,
            s * 0.434 + 0.127 * Math.sin(k * 1.257),
            1.298,
            0.127 * Math.cos(k * 1.257),
            0.116,
            0.128,
            0.116,
          )
      }
      if (kind === 'echo') {
        piece(barrel, gold, s * 0.297, 1.276, 0, 0.065, 0.314, 0.067)
        for (const k of side)
          piece(barrel, gold, s * 0.294 + 0.066 * k, 1.547, 0, 0.05, 0.292, 0.05)
      }
      if (kind === 'mirror')
        for (let k = 1; k <= 3; k++)
          piece(
            spike,
            alloy,
            0.103 * k * s,
            1.372 - 0.045 * k,
            0,
            0.153,
            0.353,
            0.15,
            -s * k * 0.304,
          )
    }
    if (kind === 'magnetic') piece(spike, iron, 0, 1.436, -0.078, 0.291, 0.481, 0.476, -0.462)
    if (kind === 'echo') ring(gold, 0, 0.71, 0.351, 0.398)
  }
  return { root, figure, joints, orbits }
}
