import * as T from 'three'
import { block, cube, timber, leaf, rock, diamond, glass } from '../valley.mjs'

const crown = new T.DodecahedronGeometry(0.54, 1)
const rim = new T.TorusGeometry(0.5, 0.032, 6, 36)
const lamp = new T.SphereGeometry(0.5, 8, 6)
const bark = '#693523',
  honey = '#d99139',
  red = '#c33427',
  gold = '#ffbd4a',
  midnight = '#253950',
  lit = '#fff5b3'

/** The tree grows on a raised stone island with a shrine nestled between its roots. */
export function lanternTree(piece) {
  piece(timber, '#a07556', 0, 0.22, 0, 3.13, 0.47, 3.13)
  piece(timber, '#799440', 0, 0.47, 0, 2.92, 0.16, 2.92)
  piece(timber, bark, 0, 1.96, 0, 1.18, 3.35, 1.16)
  piece(timber, honey, 0, 1.45, 0, 1.31, 0.19, 1.31)
  piece(timber, red, 0, 1.66, 0, 1.27, 0.23, 1.27)
  const colors = ['#c94322', '#e3681d', '#f49b25', '#bc3926', '#faad32', '#e25a21']
  for (let j = 0; j < 10; j++) {
    const a = (j * Math.PI) / 5,
      x = Math.sin(a),
      z = Math.cos(a)
    piece(timber, bark, x * 0.78, 0.71, z * 0.78, 0.39, 1.43, 0.47, a, 1.08)
    piece(rock, '#ae7550', x * 1.31, 0.64, z * 1.31, 0.48, 0.45, 0.52, a)
    const y = 3.45 + 0.3 * Math.cos(3 * a)
    piece(timber, bark, x * 0.85, y - 0.94, z * 0.85, 0.33, 2.24, 0.34, a, 0.93)
    const d = 1.55 + 0.19 * Math.cos(3 * a)
    piece(crown, colors[j % 6], d * x, y, d * z, 1.85, 1.46, 1.8, a)
    piece(rock, colors[(j + 1) % 6], 2.05 * x, y + 0.23, 2.05 * z, 0.95, 0.85, 1.02, a)
    const h = 1.02 + 0.28 * Math.sin(4 * a)
    piece(timber, bark, x * 1.85, y - 0.51 - h / 2, z * 1.85, 0.032, h, 0.032)
    const y0 = y - 0.48 - h
    piece(
      lamp,
      j % 3 === 1 ? '#ff7852' : lit,
      x * 1.85,
      y0,
      z * 1.85,
      0.36,
      0.47,
      0.36,
      0,
      0,
      0,
      glass,
    )
    for (const k of [-1, 1])
      piece(timber, red, x * 1.85, y0 + k * 0.19, z * 1.85, 0.27, 0.066, 0.27)
    piece(diamond, gold, x * 1.85, y0 - 0.32, z * 1.85, 0.09, 0.26, 0.09)
    if (j % 2 === 0)
      piece(crown, colors[(j + 2) % 6], 0.98 * x, y + 0.83, 0.98 * z, 2.01, 1.39, 1.94, a)
  }
  piece(crown, '#ffd258', -0.24, 4.85, 0.05, 2.16, 1.44, 2.05)
  piece(crown, '#f7a52c', 0.51, 5.13, -0.08, 1.14, 0.91, 1.17)
  for (const k of [-1, 1]) {
    piece(timber, red, k * 0.41, 1.01, 1, 0.12, 1.2, 0.12)
    piece(cube, midnight, k * 0.29, 1.68, 1, 0.77, 0.14, 0.8, 0, 0, -k * 0.37)
  }
  piece(diamond, lit, 0, 1.09, 1.05, 0.34, 0.62, 0.34, 0, 0, 0, glass)
}

/** Blue-painted mill wheels straddle the channel. The bronze blades catch the light at the rim. */
export function greatWheel(piece) {
  for (const k of [-1, 1]) {
    piece(block, '#938479', k * 1.04, 0.4, 0, 0.78, 0.82, 2.84)
    for (const v of [-1, 1])
      piece(timber, bark, k * 1.04, 1.31, v * 0.46, 0.25, 2.2, 0.25, 0, -v * 0.45)
    piece(block, honey, k * 1.04, 2.24, 0, 0.56, 0.23, 0.54)
  }
  piece(timber, midnight, 0, 2.1, 0, 0.36, 3.25, 0.36, 0, 0, Math.PI / 2)
  for (const k of [-1, 1]) {
    const side = k * 0.57
    for (const d of [3.75, 3.13])
      piece(rim, d > 3.4 ? bark : honey, side, 2.1, 0, d, d, 0.95, Math.PI / 2)
    piece(rim, '#087786', side, 2.1, 0, 2.07, 2.07, 1, Math.PI / 2)
    piece(timber, gold, k * 1.6, 2.1, 0, 0.58, 0.25, 0.58, 0, 0, Math.PI / 2)
    piece(diamond, '#66f2ea', k * 1.81, 2.1, 0, 0.4, 0.52, 0.48)
  }
  for (let j = 0; j < 16; j++) {
    const a = (j * Math.PI) / 8,
      s = Math.sin(a),
      c = Math.cos(a)
    piece(
      cube,
      j % 2 ? '#2e6983' : '#29a1a3',
      0,
      2.1 + 1.82 * c,
      1.82 * s,
      1.38,
      0.56,
      0.16,
      0,
      a + 0.3,
    )
    piece(cube, honey, 0, 2.1 + 2.04 * c, 2.04 * s, 1.44, 0.11, 0.18, 0, a + 0.3)
    if (j % 2 === 0)
      for (const k of [-1, 1])
        piece(cube, bark, k * 0.47, 2.1 + c * 0.9, s * 0.9, 0.15, 1.8, 0.16, 0, a)
  }
  for (let i = 0; i < 13; i++)
    piece(
      lamp,
      i % 3 ? '#8ce5eb' : '#efffff',
      Math.cos(i * 4) * 0.78,
      0.25 + Math.sin(i * 5) * 0.16,
      1.41 + 0.5 * Math.sin(i * 4),
      0.35,
      0.37,
      0.38,
      0,
      0,
      0,
      glass,
    )
}

/** The old aqueduct crosses an entire valley. Only the piers occupy ground. */
export function aqueduct(add, x, z) {
  const stone = '#897269',
    cream = '#dfb88a',
    water = '#58c8ce'
  for (let j = -2; j <= 2; j++) {
    const dx = x + 4 * j
    add(block, stone, dx, 1.8, z, 0.91, 4.36, 0.93)
    for (const h of [0.5, 1.65, 3.5, 4]) add(block, cream, dx, h, z, 1.15, 0.25, 1.18)
    if (j === 2) break
    for (let i = 0; i < 11; i++) {
      const a = ((i + 0.5) * Math.PI) / 11
      add(
        cube,
        i % 2 ? cream : '#c09f80',
        dx + 2 - 1.94 * Math.cos(a),
        2.01 + 1.77 * Math.sin(a),
        z,
        0.56,
        0.59,
        0.86,
        0,
        0,
        -a,
      )
    }
    add(cube, stone, dx + 2, 4.06, z, 4, 0.49, 1.08)
    add(cube, water, dx + 2, 4.34, z, 4, 0.11, 0.92, 0, 0, 0, glass)
    for (const k of [-1, 1]) add(cube, cream, dx + 2, 4.37, z + k * 0.54, 4, 0.29, 0.14)
    for (let k = 0; k < 6; k++) {
      const l = 0.22 + ((k * 5) % 6) * 0.16
      add(leaf, k % 2 ? '#5f904c' : '#3c7659', dx + 0.21 * k, 3.96 - l / 2, z + 0.63, 0.3, l, 0.24)
    }
  }
}

/** Cable hoist, double timber trusses, a hanging ore skip and a signal flag. */
export function headframe(add, x, z) {
  for (const k of [-1, 1]) {
    add(timber, bark, x + 0.43 * k, 2.4, z, 0.3, 4.96, 0.3, 0, 0, k * 0.04)
    for (let j = 1; j <= 4; j++) {
      add(cube, '#e5a750', x, j, z, 0.96, 0.14, 0.22)
      add(cube, honey, x, j + 0.5, z, 0.12, 1.35, 0.13, 0, 0, k * 0.7)
    }
  }
  add(cube, midnight, x + 1.2, 4.85, z, 5.35, 0.41, 0.42, 0, 0, 0.17)
  add(cube, honey, x + 1.2, 5.12, z, 5.4, 0.21, 0.48, 0, 0, 0.17)
  add(cube, bark, x + 1.26, 4, z, 0.2, 3.4, 0.25, 0, 0, -0.84)
  add(timber, midnight, x + 3.6, 4.74, z, 0.065, 1.61, 0.065)
  add(block, '#785548', x + 3.6, 3.65, z, 1.08, 0.71, 0.95)
  add(block, honey, x + 3.6, 3.97, z, 1.17, 0.12, 1.04)
  for (let j = 0; j < 4; j++) add(rock, midnight, x + 3.36 + j * 0.16, 4.1, z, 0.41, 0.37, 0.41)
  add(timber, bark, x, 5.42, z, 0.076, 1.84, 0.076)
  add(cube, red, x + 0.58, 6.08, z, 1.18, 0.54, 0.076)
}
