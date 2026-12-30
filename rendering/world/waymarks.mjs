import { aqueduct, headframe } from './monuments.mjs'
import { cube, block, timber, leaf, rock, diamond } from '../valley.mjs'

// All pieces join the terrain chunk's existing batches. No independent mesh or animation loop.
export function waymark(add, kind, x, z, offset = 0) {
  if (kind === 'viaduct') return aqueduct(add, x, z)
  if (kind === 'crane') return headframe(add, x, z)
  const stone = '#b5a58c',
    dark = '#58433d',
    oak = '#a45932',
    brass = '#e9aa41',
    slate = '#375675',
    ivory = '#ffe8b8',
    tile = '#b4422c',
    jade = '#32766d'
  const piece = (shape, c, u, h, v, w, l, d, yaw = 0, ax = 0, az = 0) =>
    add(shape, c, x + u, h + offset, z + v, w, l, d, yaw, ax, az)
  const box = (...p) => piece(cube, ...p)
  const drum = (c, h, w, l) => piece(timber, c, 0, h, 0, w, l, w)
  const roof = (c, h, w, l) => piece(leaf, c, 0, h, 0, w, l, w)
  const post = (u, h, l, c = dark, v = 0, w = 0.1) => piece(timber, c, u, h, v, w, l, w)
  const gem = (u, h, v, c, w = 0.18) => piece(diamond, c, u, h, v, w, w * 1.7, w)
  const banner = (u, h, c) => {
    box(c, u + 0.24, h, 0, 0.48, 0.24, 0.045)
    box(c, u + 0.54, h + 0.03, 0.03, 0.18, 0.19, 0.04, -0.32)
    gem(u, h + 0.19, 0, brass, 0.09)
  }
  const wheel = (h, v, r, blades = false) => {
    const n = blades ? 4 : 12
    for (let j = 0; j < n; j++) {
      const a = ((j + 0.5) * 2 * Math.PI) / n,
        s = Math.sin(a),
        c = Math.cos(a)
      if (blades || j % 2 === 0) box(dark, r * 0.5 * s, h + r * 0.5 * c, v, 0.06, r, 0.07, 0, 0, -a)
      if (blades)
        box(
          ivory,
          r * 0.68 * s + 0.08 * c,
          h + r * 0.68 * c - 0.08 * s,
          v - 0.018,
          0.21,
          r * 0.68,
          0.045,
          0,
          0,
          -a,
        )
      else {
        box(oak, r * s, h + r * c, v, r * 0.56, 0.11, 0.18, 0, 0, -a)
        box(brass, r * s, h + r * c, v + 0.1, 0.07, 0.08, 0.06, 0, 0, -a)
      }
    }
    piece(timber, brass, 0, h, v, 0.22, 0.44, 0.22, 0, Math.PI / 2)
  }
  box(stone, 0, 0.04, 0, 1, 0.21, 1)
  switch (kind) {
    case 'eyrie':
      post(0, 1.46, 2.8, oak, 0, 0.29)
      drum(dark, 2.61, 1.25, 0.26)
      for (let j = 0; j < 12; j++) {
        const a = (j * Math.PI) / 6
        box(
          j % 2 ? oak : brass,
          0.56 * Math.sin(a),
          2.81 + (j % 3) * 0.036,
          0.56 * Math.cos(a),
          0.56,
          0.16,
          0.12,
          a,
          0,
          0.24,
        )
      }
      for (const u of [-0.19, 0.19]) piece(rock, ivory, u, 2.87, 0, 0.3, 0.45, 0.3)
      box(tile, 0.09, 1.36, 0, 0.81, 0.29, 0.31)
      break
    case 'kiln':
      for (const sign of [-1, 1]) {
        const h = sign === 1 ? 2.4 : 3.4
        post(sign * 0.31, h / 2, h, '#9d4930', 0, 0.52)
        for (const y of [h - 0.24, h * 0.41, 0.26]) post(sign * 0.31, y, 0.16, dark, 0, 0.59)
        for (let j = 0; j < 3; j++)
          box('#ffbd45', sign * 0.31, 0.51 + j * 0.14, 0.257, 0.27, 0.08, 0.055)
        post(sign * 0.31, h, 0.1, brass, 0, 0.61)
      }
      break
    case 'kite':
      post(0, 1.36, 2.72)
      for (let j = 0; j < 3; j++) {
        const a = j * 0.62 - 0.6
        box([tile, jade, brass][j], a, 2.48 + j * 0.72, 0, 0.67, 0.67, 0.071, 0, 0, 0.7854)
        box(ivory, a, 2.48 + j * 0.72, 0.046, 0.045, 0.94, 0.04)
        box(jade, a, 2.48 + j * 0.72, 0.046, 0.95, 0.043, 0.046)
        for (let k = 0; k < 5; k++)
          box(
            k % 2 ? brass : ivory,
            a + Math.sin(k * 1.7) * 0.055,
            1.94 + j * 0.72 - k * 0.13,
            0.06,
            0.086,
            0.156,
            0.046,
            0,
            0,
            Math.cos(k) * 0.5,
          )
      }
      break
    case 'crossing':
      post(0, 1.13, 2.22, oak, 0, 0.17)
      banner(0, 2.1, tile)
      for (const sign of [-1, 1])
        box(ivory, sign * 0.23, 1.36 + sign * 0.19, 0, 0.84, 0.19, 0.21, 0.18 * sign)
      break
    case 'mill':
      drum(ivory, 1, 0.86, 1.85)
      drum(dark, 0.32, 0.94, 0.32)
      drum(oak, 1.48, 0.94, 0.17)
      for (const a of [-1, 1]) box(slate, 0.2 * a, 1, 0.4, 0.12, 0.23, 0.06)
      roof(tile, 2.12, 1.28, 0.68)
      post(0, 2.6, 0.48)
      banner(0, 2.8, jade)
      wheel(1.77, 0.59, 1.09, true)
      break
    case 'oak':
    case 'willow': {
      const amber = kind === 'oak'
      drum(dark, 0.86, 0.41, 1.59)
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4,
          u = Math.sin(a),
          v = Math.cos(a),
          h = 1.54 + i * 0.112
        piece(timber, oak, u * 0.27, h - 0.46, v * 0.27, 0.13, 0.96, 0.14, a, 0.7)
        piece(
          rock,
          (amber ? ['#e77528', '#efab23', '#ffc443'] : ['#2f817b', '#679f58', '#88b64f'])[i % 3],
          u * 0.51,
          h,
          v * 0.51,
          0.97,
          1,
          0.95,
          a,
        )
        if (!amber || i % 2 === 0) {
          post(u * 0.65, h - 0.49, 0.92, amber ? dark : jade, v * 0.65, 0.04)
          gem(u * 0.65, h - 0.94, v * 0.65, amber ? '#fff5ad' : '#94ce75', 0.15)
        }
      }
      piece(rock, amber ? '#ffe078' : '#77bd6b', 0, 2.39, 0, 1.25, 0.94, 1.1)
      break
    }
    case 'arch':
    case 'ruin': {
      const broken = kind === 'ruin'
      for (const s of [-1, 1]) {
        const top = broken && s > 0 ? 0.81 : 1.78
        box(stone, s * 0.36, top / 2, 0, 0.25, top, 0.58)
        for (const y of [0.22, top - 0.09]) box(ivory, s * 0.36, y, 0, 0.36, 0.19, 0.72)
        if (top > 1) box(stone, 0.19 * s, 1.45, 0, 0.24, 0.55, 0.55, 0, 0, -s * 0.7)
      }
      if (!broken) {
        box(ivory, 0, 1.82, 0, 1.52, 0.18, 0.76)
        box('#42a4b0', 0, 1.93, 0, 1.49, 0.06, 0.62)
        for (const s of [-1, 1]) box(stone, 0, 1.99, s * 0.36, 1.59, 0.2, 0.1)
      }
      for (let j = 0; j < 4; j++)
        piece(rock, '#6b8848', -0.38 + 0.15 * j, 1.94 - j * 0.11, 0.39, 0.2, 0.36, 0.2)
      break
    }
    case 'pikes':
    case 'vane':
    case 'beacon':
    case 'bell':
    case 'spire': {
      const sea = kind === 'beacon' || kind === 'spire',
        signal = kind === 'pikes'
      drum(sea ? ivory : stone, 0.77, 0.84, 1.43)
      for (const y of [0.32, 1.09, 1.48]) drum(sea ? tile : dark, y, 0.94, 0.16)
      drum(sea ? '#ffcc56' : brass, 1.9, 0.46, 0.65)
      drum(sea ? ivory : brass, 1.6, 0.64, 0.12)
      for (const u of [-0.32, 0.32]) for (const v of [-0.32, 0.32]) post(u, 1.94, 0.87, dark, v)
      roof(sea ? slate : signal ? tile : jade, 2.52, 1.57, 0.77)
      post(0, 2.98, 0.61)
      if (kind === 'vane') {
        box(brass, 0, 3.07, 0, 1.09, 0.08, 0.08)
        gem(-0.5, 3.07, 0, brass, 0.25)
      } else banner(0, 3.13, signal ? tile : sea ? jade : brass)
      if (kind === 'spire' || signal)
        for (const u of [-0.43, 0.43]) {
          post(u, 0.92, 1.79, oak, 0.4)
          gem(u, 1.81, 0.4, '#ff843f', 0.25)
        }
      break
    }
    case 'crystal':
    case 'obelisk':
      for (let j = -2; j <= 2; j++) {
        const h = 2.5 - Math.abs(j) * 0.69
        piece(
          diamond,
          kind === 'obelisk'
            ? brass
            : ['#4988c0', '#6be3e9', '#437dcd', '#5fc9ef', '#777bc4'][j + 2],
          j * 0.21,
          h * 0.47,
          0.14 * (j % 2),
          0.59,
          h,
          0.6,
          0.12 * j,
          0,
          -j * 0.24,
        )
      }
      for (const u of [-0.34, 0.33]) piece(rock, slate, u, 0.19, 0.24, 0.55, 0.58, 0.54)
      break
    case 'gear':
    case 'wheel':
      for (const s of [-1, 1]) box(dark, s * 0.36, 0.58, 0, 0.19, 1, 0.33, 0, 0, s * 0.27)
      wheel(1.06, 0.24, 0.79)
      if (kind === 'gear') wheel(0.49, 0.44, 0.35)
      else box(jade, 0, 0.19, 0.39, 1.42, 0.15, 0.37)
      break
    case 'scope':
      drum(stone, 0.4, 1, 0.62)
      drum(oak, 1, 0.21, 0.91)
      for (const s of [-1, 1]) box(dark, 0.31 * s, 0.97, 0, 0.1, 0.92, 0.13, 0, 0, s * 0.47)
      for (const [u, r, c] of [
        [-0.49, 0.21, brass],
        [-0.13, 0.36, slate],
        [0.22, 0.4, brass],
        [0.52, 0.5, slate],
        [0.75, 0.59, brass],
      ])
        piece(timber, c, u, 1.65 + u * 0.55, 0, r, 0.39, r, 0, 0, -1.07)
      break
    case 'boat':
    case 'hulk':
      piece(rock, oak, 0, 0.38, 0, 1.95, 0.76, 0.84)
      box(dark, 0, 0.6, 0, 1.58, 0.12, 0.6)
      post(0, 1.53, 2.04)
      banner(0, 2.45, tile)
      for (let j = 0; j < 7; j++)
        box(
          kind === 'hulk' ? ivory : jade,
          -0.26 + j * 0.05,
          1 + j * 0.17,
          0,
          1.12 - j * 0.13,
          0.18,
          0.1,
          0,
          0,
          0.08,
        )
      break
    case 'campfire':
    case 'tent':
      for (const s of [-1, 1])
        box(s < 0 ? tile : ivory, 0.23 * s, 0.64, 0, 0.09, 1.22, 0.97, 0, 0, s * 0.44)
      box(oak, 0, 0.73, 0.45, 0.05, 1.17, 0.05)
      if (kind === 'campfire')
        for (let j = 0; j < 4; j++)
          gem(j * 0.12 - 0.19, 0.36 + (j % 2) * 0.1, 0.61, j % 2 ? '#ff8327' : '#ffcc50', 0.25)
      break
    case 'cart':
      box(dark, 0, 0.62, 0, 1.11, 0.48, 0.68)
      for (const u of [-0.34, 0.34]) {
        piece(rock, slate, u, 0.92, 0, 0.58, 0.6, 0.54)
        piece(timber, brass, u, 0.32, 0.37, 0.4, 0.12, 0.4, 0, Math.PI / 2)
      }
      break
  }
}
