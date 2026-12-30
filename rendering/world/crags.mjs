import { cube, timber, block, rock } from '../valley.mjs'
import { chasm, stairs, ladders, highBridge, shelfHeight, width, hash } from './terrain.mjs'

/** Stone courses, rope spans and climbing aids use the resident chunk batches and tile pick IDs. */
export function reliefDetail(add, t) {
  const { x, z, i, rise: y } = t
  if (highBridge.has(i)) {
    add(cube, '#804534', x, y - 0.012, z, 1, 0.106, 1.012)
    const side = x === 143 ? -1 : 1
    const u = x + 0.43 * side
    const height = (dz) => y + 0.61 + 0.017 * (z - 89 + dz) ** 2
    const h = height(0)
    const angle = Math.atan(height(0.5) - height(-0.5))
    add(timber, '#6e4730', u, h, z, 0.071, 1.07, 0.071, 0, Math.PI / 2 - angle)
    add(cube, '#e3bb70', u, (h + y + 0.09) / 2, z, 0.042, h - y, 0.042)
    add(cube, '#65472f', u, y + 0.27, z, 0.06, 0.05, 1.01)
    if (Math.abs(z - 89) === 8) {
      add(block, '#77503a', u, (h + 0.65) / 2, z, 0.28, h + 0.87, 0.31)
      for (const dy of [-0.07, 0.16, 0.49]) add(cube, '#f5b944', u, h + dy, z, 0.315, 0.086, 0.343)
      add(block, '#fff2a4', u, h + 0.7, z, 0.239, 0.36, 0.251)
    }
    return
  }
  if (!y) return
  if (stairs.has(i)) {
    const d = stairs.get(i)
    for (const k of [-1, 1]) add(cube, '#fbe2aa', x + k * 0.255, y + 0.071, z, 0.078, 0.025, 0.94)
  }
  for (const d of [width, -width, 1, -1]) {
    const drop = y - shelfHeight(i + d)
    if (drop < 0.73 || !shelfHeight(i)) continue
    const a = d % width,
      b = Math.trunc(d / width)
    for (let j = 0; j < Math.ceil(drop / 0.43); j++) {
      const w = 0.049 + hash(i, j) * 0.051
      add(
        block,
        ['#a35d42', '#92503f', '#ba7650'][(i + j) % 3],
        x + a * 0.481,
        y - 0.207 - 0.43 * j,
        z + b * 0.481,
        a ? w : 0.996,
        0.417,
        b ? w : 0.996,
      )
    }
  }
  if (ladders.has(i)) {
    const base = shelfHeight(i + width),
      height = y - base
    for (const k of [-1, 1]) {
      const u = x + k * 0.319
      add(block, '#663d27', u, base + height / 2 + 0.14, z + 0.586, 0.105, height + 0.36, 0.113)
      for (const v of [base + 0.25, y - 0.16, y + 0.27])
        add(cube, '#f4b44c', u, v, z + 0.586, 0.119, 0.093, 0.124)
    }
    const n = Math.round(height / 0.262)
    for (let j = 0; j <= n; j++)
      add(cube, '#f4c67e', x, base + (j * height) / n + 0.047, z + 0.594, 0.61, 0.095, 0.104)
  }
}

/** The gully floor sits above the global water plane, below both raised banks. */
export function gully(add, i, x, z) {
  const edge = [width, -width, 1, -1].some((n) => !chasm.has(i + n) && !highBridge.has(i + n))
  const h = hash(x, z)
  add(cube, edge ? '#63596a' : '#413f56', x, -0.239, z, 1.01, 0.265, 1.01)
  if (edge || h > 0.82)
    add(
      rock,
      h > 0.5 ? '#75697a' : '#514c68',
      x,
      -0.12,
      z,
      0.55 + h * 0.48,
      edge ? 0.62 + h : 0.43,
      0.73,
      h * 5,
    )
}
