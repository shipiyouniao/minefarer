import * as T from 'three'
import { block, cube, timber, leaf, diamond, glass } from '../valley.mjs'
const ball = new T.SphereGeometry(0.5, 14, 10)
const bevel = new T.CylinderGeometry(0.51, 0.48, 1, 8)
const circle = new T.TorusGeometry(0.42, 0.06, 6, 18)
const cloth = {
  shop: '#c14c39',
  forge: '#344765',
  equipment: '#3e7675',
  inn: '#965d47',
  professions: '#45689c',
  missions: '#348565',
  achievements: '#754c71',
}
const ink = '#243049',
  wood = '#683820',
  oak = '#ae6736',
  trim = '#ebb464',
  cream = '#ffdfab',
  gold = '#ffd266',
  lit = '#fff1ad'

/** An entire facade shares the door's hit target. Open buildings pick individual floor tiles. */
export function district(batch, t, open) {
  const { x, z, plot } = t
  const { shop, feature } = plot
  const { add } = batch
  const reed = plot.city === 'reed-camp'
  const inside = shop && shop.door === open
  const panel = reed ? '#9eced0' : '#f4d2a3'
  const piece = (shape, color, a, h, b, w, l, d, turn = 0, rx = 0, rz = 0, material) =>
    add(shape, color, x + a, h, z + b, w, l, d, turn, rx, rz, material)
  const box = (color, a, h, b, w, l, d, rot = 0) => piece(block, color, a, h, b, w, l, d, rot)
  const lamp = (a, h, b) => {
    piece(timber, wood, a, h / 2, b, 0.097, h, 0.097)
    box(ink, a, h, b, 0.32, 0.07, 0.32)
    piece(block, lit, a, h + 0.19, b, 0.221, 0.32, 0.221, 0, 0, 0, glass)
    piece(leaf, ink, a, h + 0.45, b, 0.535, 0.216, 0.535)
    piece(diamond, trim, a, h + 0.617, b, 0.09, 0.132, 0.09)
  }
  if (feature) {
    if (feature === 'lamp') lamp(0, 1.33, 0)
    if (feature === 'tree') {
      piece(timber, wood, 0, 0.58, 0, 0.24, 1.06, 0.24)
      for (let i = 0; i < 5; i++)
        piece(
          ball,
          reed
            ? ['#338381', '#54915c', '#6aaa69'][i % 3]
            : ['#ed933f', '#cd5933', '#f7ba4b'][i % 3],
          Math.sin(i * 2) * 0.37,
          0.97 + 0.206 * i,
          Math.cos(i * 2) * 0.27,
          1.22,
          1.07,
          1.3,
        )
    }
    if (feature === 'planter') {
      box(oak, 0, 0.24, 0, 0.96, 0.38, 0.58)
      box('#5c985b', 0, 0.45, 0, 0.91, 0.21, 0.55)
      for (let i = 0; i < 8; i++)
        piece(
          ball,
          i % 2 ? '#fffacb' : '#ea685a',
          Math.sin(i * 9) * 0.34,
          0.61 + Math.sin(i) * 0.07,
          Math.cos(i * 2) * 0.18,
          0.15,
          0.14,
          0.15,
        )
    }
    if (feature === 'bench') {
      for (const a of [-0.34, 0.34]) box(wood, a, 0.25, 0, 0.12, 0.45, 0.42)
      for (let j = -1; j <= 1; j++) box(oak, 0, 0.49, j * 0.18, 1, 0.08, 0.165)
      box(oak, 0, 0.72, -0.22, 1, 0.21, 0.09)
    }
    if (feature === 'fountain') {
      piece(bevel, '#8e8997', 0, 0.22, 0, 1.68, 0.4, 1.68)
      piece(bevel, '#65cde1', 0, 0.435, 0, 1.53, 0.053, 1.53)
      piece(bevel, '#9e98ab', 0, 0.62, 0, 0.34, 0.55, 0.34)
      piece(bevel, '#dad3c1', 0, 1, 0, 0.88, 0.17, 0.88)
      piece(diamond, '#a6fffe', 0, 1.43, 0, 0.32, 0.74, 0.32, 0, 0, 0, glass)
      for (let j = 0; j < 8; j++)
        piece(
          timber,
          '#9de8f0',
          Math.sin(0.785 * j) * 0.398,
          0.71,
          Math.cos(0.785 * j) * 0.398,
          0.055,
          0.52,
          0.055,
        )
    }
    if (feature === 'waterwheel') {
      for (const a of [-0.2, 0.2]) piece(circle, wood, 0, 0.81, a, 2.32, 2.32, 1.15, 0, 0, 0)
      for (let j = 0; j < 6; j++)
        piece(cube, oak, 0, 0.81, 0, 0.089, 2.14, 0.44, 0, 0, (j * Math.PI) / 6)
      piece(timber, trim, 0, 0.81, 0, 0.26, 0.83, 0.26, 0, Math.PI / 2)
    }
    if (feature === 'cargo') {
      box(oak, 0, 0.42, 0, 0.8, 0.73, 0.78)
      for (const d of [-0.28, 0.28]) box(wood, d, 0.42, 0, 0.09, 0.75, 0.82)
      piece(timber, trim, 0.12, 0.99, 0.034, 0.41, 0.38, 0.41)
    }
  }
  if (!shop) return
  const a = x - shop.x,
    b = z - shop.z,
    color = cloth[shop.trade],
    wall = shop.shell.has(t.i)
  const click = inside ? t.i : shop.door
  batch.pickAs(click)
  if (wall) {
    box(wood, 0, 0.21, 0, 1, 0.33, 1)
    if (inside) {
      box(panel, 0, 0.41, 0, 0.96, 0.15, 0.94)
      if (b === -2) {
        box(wood, 0, 0.86, 0, 1, 1.15, 0.47)
        for (let j = 0; j < 3; j++) {
          box(oak, 0, 0.56 + j * 0.36, 0.24, 0.96, 0.075, 0.39)
          for (let d = -1; d <= 1; d++)
            box(
              [trim, color, cream, '#57958b'][(d + j + 4) % 4],
              d * 0.236,
              0.713 + j * 0.36,
              0.23,
              0.16,
              0.24,
              0.17,
            )
        }
      }
      return
    }
    box(panel, 0, 1, 0, 0.995, 1.58, 0.98)
    if (a === -2 || a === 2 || Math.abs(a) === 1) box(wood, 0, 0.98, 0, 0.19, 1.86, 1.025)
    if ((Math.abs(b) === 2 && a === 0) || (Math.abs(a) === 2 && Math.abs(b) < 1)) {
      const side = Math.abs(a) === 2
      const dx = side ? Math.sign(a) * 0.51 : 0,
        dz = side ? 0 : Math.sign(b) * 0.51
      box(wood, dx, 1, dz, side ? 0.064 : 0.69, 0.82, side ? 0.69 : 0.064)
      piece(
        block,
        '#ffd58a',
        dx * 1.06,
        1,
        dz * 1.06,
        side ? 0.042 : 0.54,
        0.67,
        side ? 0.54 : 0.042,
        0,
        0,
        0,
        glass,
      )
      box(oak, dx * 1.11, 1, dz * 1.11, side ? 0.04 : 0.075, 0.69, side ? 0.075 : 0.04)
      box(oak, dx * 1.13, 1, dz * 1.13, side ? 0.045 : 0.56, 0.07, side ? 0.56 : 0.045)
    }
  }
  if (t.i === shop.merchant) {
    box(wood, 0, 0.33, 0.38, 2.72, 0.57, 0.44)
    box(oak, 0, 0.654, 0.38, 2.81, 0.1, 0.54)
    box(trim, 0, 0.51, 0.61, 2.68, 0.052, 0.043)
    piece(leaf, color, 0, 0.51, 0, 0.68, 0.8, 0.68)
    piece(ball, '#ffd3a2', 0, 0.99, 0.03, 0.63, 0.64, 0.63)
    piece(ball, wood, 0, 1.143, 0.014, 0.67, 0.41, 0.69)
    for (const s of [-1, 1]) piece(ball, ink, s * 0.118, 1, 0.316, 0.062, 0.1, 0.055)
    piece(bevel, color, 0, 1.29, 0, 0.72, 0.18, 0.72)
    piece(bevel, trim, 0, 1.187, 0, 0.75, 0.047, 0.75)
    if (shop.trade === 'forge') {
      box(ink, -0.89, 0.832, 0.35, 0.36, 0.25, 0.31)
      box('#47505e', -0.89, 1, 0.36, 0.63, 0.14, 0.36)
      box(oak, 0.93, 0.76, 0.38, 0.53, 0.068, 0.078)
      box('#7399a7', 0.74, 0.827, 0.41, 0.2, 0.19, 0.32)
    } else
      for (const s of [-1, 1])
        for (let j = -1; j <= 1; j++) {
          piece(bevel, j === 0 ? color : trim, s * 0.89 + j * 0.218, 0.84, 0.35, 0.19, 0.23, 0.16)
          piece(
            ball,
            j === 0 ? '#fde785' : '#ef9173',
            s * 0.89 + j * 0.218,
            1,
            0.35,
            0.135,
            0.12,
            0.135,
          )
        }
  }
  if (inside) return
  if (t.i === shop.door) {
    box(wood, 0, 0.993, 0, 0.94, 1.92, 0.24)
    for (const s of [-1, 1]) {
      box(oak, s * 0.535, 1, 0, 0.15, 2.14, 0.48)
      box(brassTone(s), s * 0.518, 1.62, 0.25, 0.145, 0.14, 0.099)
    }
    lamp(0.9, 1.09, 0.69)
    box(oak, 0, 1.91, 0.21, 1.8, 0.43, 0.36)
    box(color, 0, 1.92, 0.416, 1.59, 0.29, 0.075)
    piece(diamond, lit, 0, 1.93, 0.476, 0.17, 0.24, 0.13, 0, 0, 0, glass)
    piece(ball, gold, 0.26, 0.92, 0.142, 0.113, 0.113, 0.113)
    for (let j = -3; j <= 3; j++)
      piece(block, j % 2 ? cream : color, j * 0.244, 1.6, 0.58, 0.251, 0.12, 0.82, 0, 0.25)
  }
  if (a === 0 && b === 0) {
    for (const s of [-1, 1]) {
      for (let j = 0; j < 5; j++) {
        const dist = 0.28 + j * 0.545
        const h = 3.19 - dist * 0.431
        piece(block, color, 0, h, s * dist, 5.62, 0.19, 0.696, 0, s * 0.407)
        piece(
          block,
          j === 4 ? trim : color,
          0,
          h + 0.057,
          s * (dist + 0.263),
          5.71,
          0.128,
          0.164,
          0,
          s * 0.407,
        )
      }
      box(wood, 0, 1.985, s * 2.62, 5.53, 0.166, 0.19)
    }
    for (const side of [-1, 1])
      for (let k = 0; k < 4; k++)
        box(k === 0 ? wood : panel, side * 2.3, 2.094 + k * 0.25, 0, 0.35, 0.288, 4.96 - 1.12 * k)
    box(reed ? '#c28e4a' : wood, 0, 3.17, 0, 5.81, 0.27, 0.25)
    for (const s of [-1, 1]) piece(diamond, gold, 2.8 * s, 3.41, 0, 0.19, 0.35, 0.19)
    if (shop.trade === 'forge' || shop.trade === 'inn') {
      box('#625458', 1.43, 3.12, -0.67, 0.54, 1.31, 0.56)
      box('#a98569', 1.43, 3.74, -0.67, 0.76, 0.2, 0.77)
      box('#423e44', 1.43, 3.86, -0.67, 0.42, 0.07, 0.48)
    }
  }
}
function brassTone(sign) {
  return sign < 0 ? '#ffdb73' : '#c98b37'
}
