import { lanternTree, greatWheel } from './monuments.mjs'
import * as T from 'three'
import { block, cube, timber, leaf, diamond, glass } from '../valley.mjs'
const ball = new T.SphereGeometry(0.5, 14, 10)
const bevel = new T.CylinderGeometry(0.51, 0.48, 1, 8)
const circle = new T.TorusGeometry(0.42, 0.06, 6, 18)
const cloth = {
  cottage: '#b05631',
  carpenter: '#40767c',
  kitchen: '#ca6438',
  post: '#a63440',
  clockshop: '#55477c',
  fisher: '#217b8b',
  loft: '#b87248',
  boatshop: '#284875',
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
  const angle = shop
    ? { south: 0, east: Math.PI / 2, north: Math.PI, west: -Math.PI / 2 }[shop.facing]
    : 0
  const right = Math.round(Math.cos(angle)),
    forward = Math.round(Math.sin(angle))
  const y = (t.rise ?? 0) - (inside ? 0 : (plot.elevation ?? 0))
  let upper = 0
  const piece = (shape, color, a, h, b, w, l, d, turn = 0, rx = 0, rz = 0, material) =>
    add(
      shape,
      color,
      x + a * right + b * forward,
      h + y + upper,
      z + b * right - a * forward,
      w,
      l,
      d,
      turn + angle,
      rx,
      rz,
      material,
    )
  const box = (color, a, h, b, w, l, d, rot = 0) => piece(block, color, a, h, b, w, l, d, rot)
  const lamp = (a, h, b) => {
    piece(timber, wood, a, h / 2, b, 0.097, h, 0.097)
    box(ink, a, h, b, 0.32, 0.07, 0.32)
    piece(block, lit, a, h + 0.19, b, 0.221, 0.32, 0.221, 0, 0, 0, glass)
    piece(leaf, ink, a, h + 0.45, b, 0.535, 0.216, 0.535)
    piece(diamond, trim, a, h + 0.617, b, 0.09, 0.132, 0.09)
  }
  if (t.sprout) {
    box(wood, 0, 0.095, 0, 0.94, 0.31, 0.96)
    box('#663a29', 0, 0.26, 0, 0.835, 0.08, 0.82)
    for (const k of [-1, 1]) {
      box(oak, k * 0.44, 0.257, 0, 0.061, 0.13, 0.98)
      box(trim, 0, 0.257, k * 0.44, 0.88, 0.13, 0.06)
      if (t.sprout === 'bare') continue
      const ready = t.sprout === 'ready'
      const y = ready ? 0.531 : 0.33
      if (ready) piece(ball, '#e95150', k * 0.197, 0.413, k * 0.121, 0.39, 0.37, 0.4)
      for (const n of [-1, 1])
        piece(
          ball,
          '#83c459',
          k * 0.197 + 0.069 * n,
          y + 0.08,
          k * 0.121,
          0.17,
          ready ? 0.43 : 0.23,
          0.17,
          0,
          0,
          n * 0.66,
        )
    }
    return
  }
  if (feature === 'lanternTree') return lanternTree(piece)
  if (feature === 'greatWheel') return greatWheel(piece)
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
  // The boat is moored in the four-wide canal across from the fishing pier. It has no walkable tile.
  if (!shop && t.wharf) {
    batch.pickAs(null)
    const ferry = t.wharf === 'ferry'
    const paint = ferry ? '#178381' : '#31547c'
    for (let j = -5; j <= 5; j++) {
      const w = 1.6 - j * j * 0.043
      const h = 0.012 * j * j
      const dz = 0.5 + j * 0.29
      box(wood, -1.72, h - 0.18, dz, w, 0.426, 0.319)
      box(oak, -1.72, h + 0.058, dz, w, 0.102, 0.295)
      for (const k of [-1, 1]) {
        box(paint, -1.72 + (k * w) / 2, h + 0.155, dz, 0.189, 0.316, 0.335)
        box(trim, -1.72 + (k * w) / 2, h + 0.329, dz, 0.194, 0.058, 0.331)
      }
    }
    if (ferry) {
      for (const u of [-1, 1])
        for (const k of [-1, 1])
          box(wood, -1.72 + u * 0.617, 0.764, 0.48 + k * 0.706, 0.094, 1.32, 0.094)
      for (let j = -3; j <= 3; j++) {
        box(
          j % 2 ? cream : paint,
          -1.72 + 0.24 * j,
          1.52 - 0.069 * Math.abs(j),
          0.49,
          0.26,
          0.115,
          1.846,
        )
      }
      for (const u of [-1, 1]) box(trim, -1.72 + u * 0.423, 0.342, 0.51, 0.341, 0.099, 1.55)
      piece(ball, gold, -1.71, 1.117, 1.456, 0.284, 0.32, 0.297)
      piece(bevel, trim, -1.71, 0.992, 1.456, 0.396, 0.086, 0.399)
    } else {
      box(wood, -1.72, 1.692, 0.391, 0.114, 3.23, 0.118)
      for (let k = 0; k < 8; k++) {
        box(cream, -1.94, 1.02 + 0.226 * k, 0.413, 1.415 - 0.137 * k, 0.23, 0.117)
      }
      box(wood, -1.72, 2.886, 0.391, 1.954, 0.082, 0.116)
      const colors = ['#c64034', '#dc932f', gold, '#0ca488', '#3587cb', '#6656bb', '#bf568d']
      for (const [i, c] of colors.entries())
        box(c, -1.72 + (i - 3) * 0.264, 2.697, 0.49, 0.204, 0.328, 0.069)
    }
  }
  if (!shop) return
  const a = (x - shop.x) * right - (z - shop.z) * forward,
    b = (x - shop.x) * forward + (z - shop.z) * right,
    w = shop.halfWidth,
    d = shop.halfDepth
  const guild = shop.trade === 'missions',
    temple = shop.trade === 'professions',
    market = shop.trade === 'shop'
  const forge = shop.trade === 'forge',
    inn = shop.trade === 'inn'
  const color = reed
    ? ({ shop: '#178586', missions: '#245e83', professions: '#7b6998', inn: '#a1524a' }[
        shop.trade
      ] ?? cloth[shop.trade])
    : cloth[shop.trade]
  const wall = shop.shell.has(t.i)
  const desk = shop.counters.find((c) => c.merchant === t.i)
  const item = t.decor === 'desk' ? 'table' : t.decor === 'bed' ? 'bed' : shop.furniture.get(t.i)
  batch.pickAs(inside ? t.i : shop.door)
  if (inside) {
    if (guild) {
      if (b <= -2 && wall) {
        box(oak, 0, 1.02, 0, 1, 2, 1)
        upper = 1.9
      }
      if (plot.stair) {
        for (const k of [-1, 1]) {
          box(oak, 0, -0.057 * k, -k * 0.25, 1, 0.175, 0.493)
          box(trim, 0, 0.046 - 0.057 * k, 0.211 - 0.25 * k, 1, 0.047, 0.052)
        }
      }
      if (item === 'banister') {
        const cross = b === -1 && Math.abs(a) > 2
        box(wood, 0, 0.44, 0, 0.126, 0.8, 0.126)
        box(trim, 0, 0.87, 0, 0.21, 0.078, 0.21)
        if (cross) box(oak, 0, 0.94, 0, 1.2, 0.099, 0.101)
        else piece(block, oak, 0, 0.86, 0, 0.121, 0.139, 1.14, 0, 0.36)
        return
      }
    }
    if (wall) {
      box(wood, 0, 0.23, 0, 1, 0.36, 1)
      box(panel, 0, 0.45, 0, 0.98, 0.12, 0.99)
      if (b === -d) {
        box(wood, 0, 0.96, -0.15, 1, 1.65, 0.5)
        if (a === 0 && (guild || temple)) {
          box(color, 0, 1.48, 0.14, 0.97, 1.98, 0.11)
          piece(diamond, gold, 0, 1.6, 0.23, 0.54, 0.84, 0.18)
          piece(diamond, lit, 0, 1.63, 0.37, 0.28, 0.54, 0.13, 0, 0, 0, glass)
        } else
          for (let j = 0; j < 4; j++) {
            box(oak, 0, 0.46 + j * 0.36, 0.17, 0.99, 0.073, 0.38)
            if (forge && j % 2 === 0) {
              box('#78879b', 0, 0.62 + j * 0.36, 0.17, 0.68, 0.17, 0.25)
              continue
            }
            for (let k = -1; k <= 1; k++) {
              const c = [trim, color, cream, '#57958b', '#ad443a'][(a + 8 + k + j) % 5]
              if (market || inn)
                piece(bevel, c, k * 0.264, 0.612 + j * 0.36, 0.18, 0.19, 0.239, 0.2)
              else box(c, k * 0.246, 0.61 + j * 0.36, 0.17, 0.17, 0.25 + 0.03 * k, 0.18)
            }
          }
      } else if (Math.abs(a) === w && Math.abs(b) === d - 1) lamp(0, 1.06, 0)
      return
    }
    if (!plot.stair && b >= 0 && Math.abs(a) <= (temple ? 1 : 0)) {
      box(temple ? '#54417f' : color, 0, 0.075, 0, 0.995, 0.028, 1)
      for (const k of [-1, 1]) if (!temple || a === k) box(gold, k * 0.4, 0.097, 0, 0.044, 0.014, 1)
      if (b % 2 === 0) box(gold, 0, 0.101, 0, 0.24, 0.016, 0.24, 0.785)
    }
    if (desk) {
      const wide = desk.span === 1
      const apron = market
        ? ['#cf512e', '#733c8b', '#22679d', '#238468'][shop.counters.indexOf(desk)]
        : cloth[desk.trade]
      const length = wide ? 2.76 : 1.63
      box(wood, 0, 0.36, 0.35, length, 0.65, 0.48)
      box(oak, 0, 0.707, 0.36, length + 0.12, 0.108, 0.58)
      box(trim, 0, 0.515, 0.6, length, 0.055, 0.045)
      box(apron, 0, 0.39, 0.625, 0.54, 0.5, 0.049)
      piece(diamond, gold, 0, 0.43, 0.66, 0.22, 0.28, 0.055)
      piece(leaf, apron, 0, 0.57, -0.107, 0.69, 0.99, 0.69)
      piece(ball, cream, 0, 0.76, 0.031, 0.52, 0.43, 0.33)
      for (const k of [-1, 1]) {
        piece(ball, apron, k * 0.285, 0.68, 0.055, 0.22, 0.33, 0.22)
        piece(ball, '#ffca91', k * 0.25, 0.77, 0.24, 0.213, 0.166, 0.23)
      }
      const hair =
        desk.trade === 'fisher'
          ? '#e4ded1'
          : temple
            ? '#faf4de'
            : forge
              ? '#432d21'
              : guild
                ? '#753b27'
                : reed
                  ? '#1e384b'
                  : '#663d28'
      piece(ball, forge ? '#d28a5a' : '#ffd3a2', 0, 1.11, 0, 0.685, 0.692, 0.671)
      piece(ball, hair, 0, 1.27, -0.031, 0.74, 0.47, 0.73)
      for (const k of [-1, 1]) {
        piece(ball, ink, k * 0.124, 1.104, 0.316, 0.069, 0.109, 0.053)
        piece(ball, hair, k * 0.307, 1.202, -0.002, 0.136, temple ? 0.69 : 0.31, 0.39)
      }
      if (desk.trade === 'fisher') {
        piece(ball, hair, 0, 1.52, -0.19, 0.38, 0.39, 0.36)
        piece(bevel, apron, 0, 1.38, 0, 0.69, 0.07, 0.7)
        for (const k of [-1, 1]) piece(circle, oak, 0.127 * k, 1.091, 0.346, 0.236, 0.217, 0.19)
        box(wood, 0, 1.107, 0.353, 0.068, 0.024, 0.015)
      } else if (desk.trade === 'boatshop') {
        piece(bevel, '#c34b27', 0, 1.417, 0, 0.773, 0.182, 0.762)
        piece(bevel, gold, 0, 1.349, 0, 0.793, 0.04, 0.792)
        for (const k of [-1, 1])
          piece(
            diamond,
            '#cf6339',
            0.371,
            1.29 + k * 0.101,
            -0.097,
            0.13,
            0.34,
            0.14,
            0,
            0,
            k * 0.68,
          )
      } else if (temple) {
        piece(leaf, cream, 0, 1.56, 0, 0.76, 0.876, 0.706)
        piece(diamond, gold, 0, 1.49, 0.239, 0.196, 0.3, 0.082)
      } else if (forge) {
        piece(ball, hair, 0, 0.885, 0.225, 0.52, 0.45, 0.24)
        piece(bevel, '#d65c36', 0, 1.316, 0, 0.793, 0.115, 0.783)
        for (const k of [-1, 1]) piece(ball, '#79b5d0', k * 0.16, 1.37, 0.35, 0.218, 0.181, 0.113)
      } else if (inn || (market && a === 1)) piece(ball, hair, 0, 1.52, -0.15, 0.421, 0.416, 0.401)
      else {
        piece(bevel, apron, 0, 1.442, 0, 0.827, 0.233, 0.827)
        piece(bevel, gold, 0, 1.349, 0, 0.845, 0.048, 0.845)
        if (guild) piece(diamond, cream, 0.19, 1.65, 0.139, 0.153, 0.555, 0.13, 0, 0, -0.42)
      }
      if (shop.trade === 'clockshop') {
        piece(circle, gold, 0.86, 1.21, 0.53, 1.03, 1.03, 0.8)
        box(gold, 0.86, 1.37, 0.52, 0.045, 0.34, 0.04)
        box(gold, 0.97, 1.21, 0.52, 0.24, 0.05, 0.04)
      } else if (shop.trade === 'kitchen') {
        piece(bevel, ink, -0.82, 0.927, 0.31, 0.64, 0.31, 0.54)
        piece(bevel, lit, -0.82, 1.108, 0.31, 0.58, 0.028, 0.51)
        for (let j = 0; j < 4; j++)
          piece(ball, cream, 0.6 + j * 0.135, 0.82, 0.39, 0.237, 0.181, 0.241)
      } else if (shop.trade === 'boatshop' || shop.trade === 'fisher') {
        if (t.wharf === 'ferry' && desk.trade === 'fisher') {
          // Ticket stand, brass bell and the clock set to six.
          box(wood, 0.84, 1.16, 0.37, 0.61, 0.79, 0.18)
          box(cream, 0.84, 1.2, 0.47, 0.48, 0.61, 0.05)
          piece(circle, oak, 0.84, 1.225, 0.51, 0.46, 0.46, 0.4)
          box(ink, 0.84, 1.25, 0.517, 0.029, 0.31, 0.031)
          for (let k = 0; k < 4; k++)
            box(k % 2 ? trim : cream, -0.71, 0.81 + k * 0.036, 0.39, 0.43, 0.038, 0.27, k * 0.124)
          piece(ball, gold, -1.13, 0.83, 0.376, 0.21, 0.223, 0.19)
          piece(bevel, trim, -1.13, 0.805, 0.376, 0.26, 0.069, 0.236)
          return
        }
        if (t.wharf === 'school' && desk.trade === 'boatshop') {
          // A model of the bare keel, seven ribs, seven plans pinned above it.
          box(wood, -0.82, 1.093, 0.06, 1.08, 0.61, 0.094)
          box(wood, 0.86, 0.85, 0.41, 1.04, 0.12, 0.115)
          for (let n = 0; n < 7; n++) {
            const u = n - 3
            box(cream, -0.82 + u * 0.141, 1.109 + 0.034 * (n % 2), 0.12, 0.129, 0.317, 0.03)
            piece(ball, '#d45231', -0.82 + u * 0.141, 1.234, 0.148, 0.05, 0.05, 0.035)
            box(
              oak,
              0.86 + u * 0.147,
              0.905 + 0.012 * u * u,
              0.41,
              0.078,
              0.134,
              0.454 - u * u * 0.029,
            )
          }
          return
        }
        piece(bevel, wood, 0.84, 0.89, 0.39, 0.83, 0.226, 0.35)
        box(wood, 0.84, 1.19, 0.39, 0.054, 0.739, 0.049)
        box(cream, 0.99, 1.32, 0.39, 0.32, 0.44, 0.051)
        piece(circle, trim, -0.82, 1.01, 0.39, 0.711, 0.729, 0.9)
      } else if (guild || shop.trade === 'post') {
        box(cream, -0.85, 0.797, 0.32, 0.62, 0.033, 0.42, 0.145)
        box('#b73623', -0.72, 0.834, 0.39, 0.12, 0.043, 0.12)
        piece(bevel, ink, 0.833, 0.86, 0.32, 0.24, 0.25, 0.24)
        piece(diamond, cream, 1.022, 1.166, 0.32, 0.13, 0.69, 0.081, 0, 0, -0.53)
      } else if (!market) {
        for (const k of [-1, 1]) {
          piece(bevel, trim, k * 0.92, 0.89, 0.35, 0.255, 0.267, 0.25)
          piece(diamond, lit, k * 0.92, 1.1, 0.35, 0.11, 0.224, 0.11, 0, 0, 0, glass)
        }
      } else {
        for (const k of [-1, 1]) {
          if (desk.category === 'equipment') {
            box(ink, k * 0.55, 0.95, 0.34, 0.079, 0.46, 0.1)
            box(gold, k * 0.55, 1.124, 0.34, 0.33, 0.081, 0.1)
          } else if (desk.category === 'camp') {
            box(oak, k * 0.5, 0.911, 0.35, 0.384, 0.323, 0.391)
            box(gold, k * 0.5, 0.951, 0.35, 0.11, 0.35, 0.4)
          } else if (desk.category === 'professions') {
            box(cream, k * 0.5, 0.816, 0.32, 0.418, 0.122, 0.38, 0.16)
            box(ink, k * 0.5, 0.902, 0.32, 0.411, 0.057, 0.382, 0.16)
          } else {
            piece(bevel, apron, k * 0.586, 0.86, 0.38, 0.232, 0.24, 0.23)
            piece(diamond, gold, k * 0.586, 1.01, 0.38, 0.13, 0.18, 0.14)
          }
        }
      }
      return
    }
    if (t.decor === 'first-bell' || t.decor === 'seven-sails') {
      box(wood, 0, 0.12, 0, 0.95, 0.193, 0.57)
      box(trim, 0, 0.219, 0, 0.963, 0.05, 0.596)
      if (t.decor === 'first-bell') {
        for (const s of [-1, 1]) box(oak, s * 0.366, 0.743, 0, 0.104, 1.01, 0.125)
        box(wood, 0, 1.24, 0, 0.921, 0.128, 0.154)
        piece(circle, gold, 0, 1.125, 0, 0.244, 0.28, 0.31)
        piece(ball, '#dc8532', 0, 0.811, 0, 0.512, 0.646, 0.515)
        piece(bevel, gold, 0, 0.729, 0, 0.525, 0.325, 0.537)
        piece(bevel, oak, 0, 0.684, 0, 0.538, 0.037, 0.552)
        piece(bevel, gold, 0, 0.535, 0, 0.646, 0.092, 0.652)
        piece(ball, wood, 0, 0.461, 0, 0.161, 0.161, 0.158)
      } else {
        piece(bevel, '#1b616e', 0, 0.342, 0, 0.93, 0.236, 0.389)
        box(oak, 0, 0.461, 0, 0.879, 0.06, 0.342)
        box(wood, 0, 0.901, 0, 0.051, 0.906, 0.056)
        for (let k = 0; k < 5; k++)
          box(cream, -0.061, 0.631 + k * 0.116, -0.045, 0.61 - 0.08 * k, 0.128, 0.073)
        const colors = ['#c64034', '#dc932f', gold, '#0ca488', '#3587cb', '#6656bb', '#bf568d']
        for (let k = 0; k < 7; k++) {
          const u = k - 3
          box(colors[k], u * 0.139, 1.246 - 0.142 * Math.abs(u), 0.101, 0.117, 0.162, 0.052)
        }
      }
    } else if (t.decor === 'partition') {
      box(wood, 0, 0.779, 0, 1, 1.64, 1)
      for (const k of [-1, 0, 1]) box(oak, k * 0.313, 0.89, 0.507, 0.274, 1.67, 0.11)
      box(trim, 0, 1.27, 0.55, 1, 0.13, 0.12, 0.03)
    } else if (t.decor === 'vase') {
      piece(bevel, '#cf6244', 0, 0.344, 0, 0.61, 0.56, 0.61)
      for (const k of [-1, 0, 1])
        piece(
          ball,
          k ? '#73a33f' : '#a9c061',
          0.19 * k,
          0.772,
          0,
          0.469,
          0.71,
          0.464,
          0,
          0,
          -k * 0.4,
        )
      piece(ball, '#ffe285', 0, 1.12, 0, 0.31, 0.318, 0.31)
    } else if (t.decor === 'cabinet') {
      box(wood, 0, 0.686, 0, 0.94, 1.34, 0.443)
      for (const k of [0, 1, 2])
        for (const n of [-1, 0, 1])
          box(
            [trim, cream, color][(n + k + 1) % 3],
            0.253 * n,
            0.313 + 0.389 * k,
            0.231,
            0.211,
            0.315,
            0.211,
          )
    } else if (item === 'table' || item === 'goods') {
      piece(timber, wood, 0, 0.32, 0, 0.49, 0.55, 0.48)
      piece(bevel, oak, 0, 0.611, 0, 1.037, 0.137, 0.936)
      for (const k of [-1, 0, 1]) {
        if (item === 'goods')
          piece(ball, k === 0 ? '#ffbf3d' : '#d8482d', k * 0.22, 0.778, 0.06, 0.26, 0.26, 0.24)
        else piece(timber, k === 1 ? gold : cream, k * 0.24, 0.782, -0.084, 0.175, 0.24, 0.175)
      }
    } else if (item === 'rack') {
      box(wood, 0, 0.693, 0, 0.86, 1.26, 0.29)
      for (const k of [-1, 0, 1]) {
        box('#c5d4d7', k * 0.261, 0.602, 0.18, 0.135, 0.81, 0.067)
        box(gold, k * 0.261, 1, 0.178, 0.235, 0.095, 0.13)
        box(wood, k * 0.261, 1.21, 0.183, 0.088, 0.33, 0.08)
      }
    } else if (item === 'bed') {
      box(oak, 0, 0.231, 0, 0.975, 0.335, 1)
      box(cream, 0, 0.451, 0, 0.914, 0.22, 1)
      box(color, 0, 0.56, 0.18, 0.963, 0.11, 0.65)
    } else if (item === 'anvil') {
      piece(bevel, wood, 0, 0.263, 0, 0.73, 0.51, 0.71)
      box(ink, 0, 0.623, 0, 0.424, 0.345, 0.398)
      box('#647489', 0, 0.879, 0, 0.903, 0.196, 0.487)
      box(trim, 0, 1.07, 0, 0.702, 0.085, 0.112, 0.46)
      box(ink, -0.245, 1.08, 0.14, 0.22, 0.213, 0.42, 0.46)
    } else if (item) {
      piece(bevel, cream, 0, 0.32, 0, 0.795, 0.57, 0.73)
      piece(bevel, gold, 0, 0.64, 0, 0.86, 0.12, 0.82)
      piece(diamond, item === 'altar' ? '#87dfdf' : gold, 0, 1, 0, 0.49, 0.862, 0.49)
    }
    if (temple && a === 0 && b === 0) piece(circle, gold, 0, 0.114, 0, 2.9, 2.9, 1, 0, Math.PI / 2)
    return
  }

  if (wall) {
    const side = Math.abs(a) === w
    box(wood, 0, 0.223, 0, 1, 0.38, 1)
    box(panel, 0, 1.16, 0, 1.009, 1.61, 1.009)
    box(oak, 0, 0.55, 0, 1.036, 0.091, 1.036)
    if ((side ? b : a) % 2 === 0 || (side && Math.abs(b) === d))
      box(wood, 0, 1.052, 0, side ? 1.059 : 0.168, 1.923, side ? 0.164 : 1.06)
    else {
      const u = side ? Math.sign(a) : 0,
        v = side ? 0 : Math.sign(b)
      box(wood, u * 0.51, 1.162, v * 0.51, side ? 0.08 : 0.646, 0.89, side ? 0.646 : 0.08)
      piece(
        block,
        temple ? '#85e1e2' : '#ffe090',
        u * 0.55,
        1.16,
        v * 0.55,
        side ? 0.04 : 0.51,
        0.719,
        side ? 0.51 : 0.04,
        0,
        0,
        0,
        glass,
      )
      box(oak, u * 0.584, 1.16, v * 0.584, side ? 0.04 : 0.066, 0.738, side ? 0.066 : 0.04)
      box(oak, u * 0.584, 1.16, v * 0.584, side ? 0.048 : 0.56, 0.068, side ? 0.56 : 0.048)
      box(wood, u * 0.563, 0.71, v * 0.563, side ? 0.23 : 0.803, 0.08, side ? 0.803 : 0.23)
    }
    if (b === d && Math.abs(a) === w - 1 && (market || guild)) {
      box(color, 0, 1.329, 0.569, 0.79, 1.522, 0.066)
      box(gold, 0, 0.684, 0.612, 0.81, 0.132, 0.06)
      piece(diamond, gold, 0, 1.37, 0.671, 0.423, 0.684, 0.084)
    }
  }
  if (t.i === shop.door) {
    box(wood, 0, 0.993, 0, 1.11, 1.92, 0.56)
    for (const k of [-1, 1]) {
      box(oak, k * 0.535, 1, 0.2, 0.16, 2.14, 0.51)
      box(trim, k * 0.23, 0.92, 0.32, 0.051, 1.63, 0.041)
      piece(ball, gold, k * 0.109, 0.904, 0.4, 0.107, 0.12, 0.101)
      if (w > 2 || k === 1) lamp(k * 1.1, 1.24, 0.683)
    }
    if (market)
      for (let j = -10; j <= 10; j++)
        piece(block, j % 2 ? cream : color, j * 0.37, 1.913, 0.829, 0.379, 0.121, 1.44, 0, 0.244)
    else {
      box(oak, 0, 1.96, 0.42, 2.022, 0.478, 0.58)
      box(color, 0, 1.971, 0.719, 1.75, 0.292, 0.05)
      piece(diamond, gold, 0, 1.962, 0.769, 0.25, 0.263, 0.075)
    }
  }
  if (guild && (wall || t.i === shop.door)) {
    box(wood, 0, 2.04, 0, 1.1, 0.21, 1.1)
    box(panel, 0, 2.93, 0, 1, 1.73, 1)
    const side = Math.abs(a) === w
    const u = side ? Math.sign(a) : 0,
      v = side ? 0 : Math.sign(b)
    if ((side ? b : a) % 2 === 0) {
      box(wood, u * 0.53, 2.92, v * 0.53, side ? 0.09 : 0.78, 1.08, side ? 0.78 : 0.09)
      box('#ffe698', u * 0.59, 2.92, v * 0.59, side ? 0.054 : 0.58, 0.86, side ? 0.58 : 0.054)
      box(wood, u * 0.63, 2.92, v * 0.63, side ? 0.05 : 0.06, 0.87, side ? 0.06 : 0.05)
    } else box(wood, 0, 2.94, 0, side ? 1.05 : 0.14, 1.79, side ? 0.14 : 1.05)
    box(trim, 0, 3.72, 0, 1.06, 0.135, 1.06)
  }
  if (a || b) return
  if (guild) upper = 1.78
  const span = 2 * w + 1.57,
    rise = temple ? 0.674 : guild ? 0.325 : market ? 0.28 : 0.408
  const peak = 2.07 + (d + 0.75) * Math.tan(rise)
  for (const k of [-1, 1]) {
    for (let j = 0; j <= d * 2 + 1; j++) {
      const dist = 0.25 + 0.5 * j,
        h = peak - dist * Math.tan(rise)
      piece(
        cube,
        j % 2 || market ? color : cloth[shop.trade],
        0,
        h,
        k * dist,
        span,
        0.156,
        0.593 / Math.cos(rise),
        0,
        k * rise,
      )
      piece(
        cube,
        j === 2 * d + 1 ? trim : color,
        0,
        h + 0.065,
        k * (dist + 0.223),
        span + 0.04,
        0.103,
        0.103,
        0,
        k * rise,
      )
    }
    box(wood, 0, 2, k * (d + 0.741), span, 0.193, 0.168)
    for (let i = 0; i < 6; i++) {
      const h = (peak - 2) / 6
      box(
        i === 0 ? wood : panel,
        k * (w + 0.293),
        2 + h * (i + 0.5),
        0,
        0.38,
        h + 0.024,
        (2 * d + 1.44) * (1 - i / 6),
      )
    }
    if (guild || temple) {
      const u = k * (w - 0.474)
      piece(bevel, temple ? '#ede2c0' : panel, u, 1.939, d - 0.212, 1.34, 3.8, 1.34)
      piece(bevel, trim, u, 3.63, d - 0.212, 1.56, 0.26, 1.56)
      piece(leaf, color, u, 4.446, d - 0.212, 1.989, 1.765, 1.989)
      piece(diamond, gold, u, 5.4, d - 0.212, 0.231, 0.464, 0.231)
      if (guild) {
        piece(timber, wood, u, 5.87, d - 0.202, 0.07, 1.284, 0.07)
        box('#b73623', u + 0.392, 6.16, d - 0.22, 0.81, 0.396, 0.062)
      }
    }
  }
  box(wood, 0, peak, 0, span + 0.14, 0.238, 0.247)
  if (temple) {
    piece(circle, gold, 0, peak + 0.54, 0, 1.664, 1.664, 1)
    piece(diamond, lit, 0, peak + 0.54, 0, 0.364, 0.691, 0.36, 0, 0, 0, glass)
  }
  if (guild || market) {
    box(panel, 0, 3.06, d - 0.6, 2.52, 2.076, 2.469)
    for (const k of [-1, 1])
      piece(block, color, k * 0.715, 4.12, d - 0.6, 0.166, 2.067, 2.83, 0, 0, k * 0.85)
    piece(circle, gold, 0, 3.18, d + 0.693, 1.392, 1.392, 1)
    piece(ball, ink, 0, 3.18, d + 0.66, 1.072, 1.072, 0.141)
    for (const k of [-1, 1])
      piece(block, cream, 0, 3.18, d + 0.79, 0.099, 0.793, 0.06, 0, 0, k * 0.76)
  }
  if (forge || inn) {
    box('#625458', 1.43, 3.12, -0.67, 0.56, 1.36, 0.58)
    box('#a98569', 1.43, 3.74, -0.67, 0.76, 0.2, 0.77)
    box('#423e44', 1.43, 3.86, -0.67, 0.42, 0.07, 0.48)
    if (forge) for (const x of [-0.38, 0, 0.38]) box(ink, -1 + x, 3.2, 0.58, 0.284, 1.09, 0.282)
    else piece(leaf, color, -1.36, 3.09, 0.98, 1.52, 1.23, 1.52)
  }
}
