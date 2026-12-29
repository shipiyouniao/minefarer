// Landforms are authored independently of the atlas links. Joined floodplains,
// woodland glades and terraces determine where the player can explore.
export const width = 208,
  height = 144,
  size = 16
export const index = (x, z) => z * width + x
export const chunk = (x, z) => Math.floor(x / size) + ',' + Math.floor(z / size)
export function hash(x, z, k = 0) {
  let n = Math.imul(x, 73856093) ^ Math.imul(z, 19349663) ^ Math.imul(k, 83492791)
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b)
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

export const lodges = new Map([
  [index(75, 41), true],
  [index(80, 41), false],
  [index(135, 85), false],
  [index(102, 60), false],
  [index(50, 26), true],
  [index(184, 45), true],
  [index(18, 54), true],
  [index(187, 96), false],
  [index(83, 113), false],
])
const plots = new Set()
for (const i of lodges.keys())
  for (const dz of [-1, 0, 1]) for (const dx of [-1, 0, 1]) plots.add(i + dx + width * dz)
export const garden = (i) => plots.has(i)
export const valley = (x, z) => x + z * 0.34 < 118 && z < 78
export function river(x, z) {
  const channel = 52 + Math.sin((z - 30) * 0.18) * 2 - Math.max(0, Math.min(6, (z - 34) * 0.31))
  const delta = 81 + Math.sin((z - 17) * 0.21) * 2.4
  const east = 132 + Math.sin((z - 60) * 0.13) * 4
  return (
    Math.abs(x - channel) < 1.6 ||
    (Math.abs(x - delta) < 1.9 && z < 64) ||
    (Math.abs(x - east) < 2 && z < 76) ||
    Math.abs(z - 71 - 4 * Math.sin(x * 0.087)) < 1.9 ||
    Math.abs(z - 26 - 4 * Math.sin(x * 0.085)) < 1.7 ||
    (x >= 51 && x <= 81 && Math.abs(z - 37 - 1.9 * Math.sin((x - 64) * 0.23)) <= 1.1)
  )
}

// The crossings are actual plank surfaces over water, with walkable banks at both ends.
const spans = new Map()
function crossing(x, z, vertical) {
  for (let n = -5; n <= 5; n++) {
    const a = vertical ? x : x + n,
      b = vertical ? z + n : z
    if (river(a, b)) spans.set(index(a, b), { vertical })
  }
}
for (const [x, z] of [
  [62, 25],
  [71, 28],
  [39, 25],
  [72, 38],
  [56, 35],
  [28, 74],
  [96, 74],
  [108, 71],
  [142, 70],
  [173, 73],
  [185, 69],
])
  crossing(x, z, true)
for (const [x, z] of [
  [51, 45],
  [48, 65],
  [81, 32],
  [82, 53],
  [135, 46],
  [128, 40],
])
  crossing(x, z, false)

const shapes = [
  [20, 57, 15, 12],
  [33, 52, 15, 12],
  [46, 50, 16, 17],
  [49, 33, 16, 15],
  [64, 31, 18, 18],
  [79, 22, 16, 15],
  [78, 44, 18, 17],
  [88, 54, 13, 12],
  [100, 62, 17, 16],
  [114, 57, 17, 12],
  [129, 60, 18, 13],
  [148, 66, 20, 11],
  [166, 72, 14, 18],
  [181, 56, 15, 22],
  [104, 82, 15, 19],
  [118, 90, 17, 14],
  [137, 91, 22, 15],
  [157, 86, 20, 12],
  [179, 94, 17, 17],
  [181, 111, 15, 15],
  [159, 119, 20, 13],
  [134, 119, 17, 13],
  [148, 108, 12, 16],
  [96, 106, 16, 16],
  [82, 118, 17, 14],
  [63, 118, 18, 12],
  [50, 123, 14, 10],
]
export function wilderness(x, z) {
  const i = index(x, z)
  if (garden(i)) return null
  const warpX = x + 1.4 * Math.sin(z * 0.34) + 0.85 * Math.sin(x * 0.43 + z * 0.26)
  const warpZ = z + 1.9 * Math.cos(x * 0.29) + 0.76 * Math.cos(x * 0.43 - z * 0.6)
  if (!shapes.some(([cx, cz, w, h]) => ((warpX - cx) / w) ** 2 + ((warpZ - cz) / h) ** 2 < 1))
    return null
  if (spans.has(i)) return { bridge: spans.get(i) }
  if (river(x, z)) return null
  const grove =
    Math.sin(x * 0.37 + z * 0.13) +
    Math.cos(z * 0.49 - x * 0.23) +
    0.62 * Math.sin(z * 0.81 + x * 0.6)
  if (grove > 1.51 || grove < -2.25) return null
  return {}
}
export function groundTone(x, z) {
  const v = Math.sin(x * 0.21) + Math.sin(z * 0.35 - x * 0.14) + hash(x, z, 7) * 0.7
  if (valley(x, z)) return v > 1.3 ? '#e5c88b' : v < -0.85 ? '#b8c787' : '#d7d09c'
  if (x > 125 && z > 99) return v > 1 ? '#caa984' : '#bda993'
  return v > 1.45 ? '#e3c284' : v < -0.7 ? '#a5bd7d' : '#c1c58a'
}
