import type { StoryScene } from '../types/story.js'
// Landforms are authored independently of the atlas links. Joined floodplains,
// woodland glades and terraces determine where the player can explore.
export const width = 208,
  height = 192,
  size = 16
/** Pack world coordinates into one storage key. */
export const index = (x: number, z: number): number => z * width + x
/** Deterministic noise for geography and mine pockets. */
export function hash(x: number, z: number, k = 0): number {
  let n = Math.imul(x, 73856093) ^ Math.imul(z, 19349663) ^ Math.imul(k, 83492791)
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b)
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

export const lodges = new Map<number, boolean>([
  [index(157, 126), false],
  [index(113, 80), false],
  [index(59, 23), true],
  [index(190, 39), true],
  [index(27, 49), true],
  [index(184, 112), false],
  [index(88, 108), false],
])
const plots = new Set<number>()
for (const i of lodges.keys())
  for (const dz of [-1, 0, 1]) for (const dx of [-1, 0, 1]) plots.add(i + dx + width * dz)
/** Keep lodges and their porches clear. */
export const garden = (i: number): boolean => plots.has(i)
/** Use the same biome boundary for the field and map. */
export const valley = (x: number, z: number): boolean => x + z * 0.34 < 118 && z < 78
/** The riverbeds continue through multiple settlements. */
export function river(x: number, z: number): boolean {
  const channel = 52 + Math.sin((z - 30) * 0.18) * 2 - Math.max(0, Math.min(6, (z - 34) * 0.31))
  const delta = z > 31 && z < 62 ? 80.5 : 81 + Math.sin((z - 17) * 0.21) * 2.4
  const east = 132 + Math.sin((z - 60) * 0.13) * 4
  return (
    (z > 86 && z < 164 && Math.abs(x - 121 - 6 * Math.sin(z * 0.12)) < 1.8) ||
    Math.abs(x - channel) < 1.6 ||
    (Math.abs(x - delta) < 1.9 && z < 64) ||
    (Math.abs(x - east) < 2 && z < 76) ||
    Math.abs(z - 71 - 4 * Math.sin(x * 0.087)) < 1.9 ||
    Math.abs(z - 26 - 4 * Math.sin(x * 0.085)) < 1.7 ||
    (x >= 51 && x <= 81 && Math.abs(z - 37 - 1.9 * Math.sin((x - 64) * 0.23)) <= 1.1)
  )
}

// The crossings are actual plank surfaces over water, with walkable banks at both ends.
const spans = new Map<number, { vertical: boolean }>()
/** Bridge river cells only, keeping the riverbanks walkable. */
function crossing(x: number, z: number, vertical: boolean): void {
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
] as const)
  crossing(x, z, true)
for (const [x, z] of [
  [51, 45],
  [48, 65],
  [81, 32],
  [82, 53],
  [135, 46],
  [128, 40],
  [121, 104],
  [116, 143],
  [123, 131],
] as const)
  crossing(x, z, false)

const shapes: readonly [number, number, number, number][] = [
  [30, 38, 25, 19],
  [15, 57, 13, 17],
  [52, 14, 29, 12],
  [107, 22, 24, 17],
  [64, 92, 24, 25],
  [64, 143, 27, 23],
  [81, 166, 39, 20],
  [109, 169, 23, 20],
  [146, 45, 28, 19],
  [189, 82, 17, 42],
  [143, 150, 29, 25],
  [107, 148, 24, 21],
  [90, 134, 19, 20],
  [167, 136, 21, 28],
  [185, 134, 18, 30],
  [181, 162, 18, 21],
  [160, 171, 23, 14],
  [135, 174, 19, 13],
  [122, 125, 32, 18],
  [115, 96, 22, 24],
  [99, 75, 17, 28],
  [153, 100, 22, 25],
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
/** Irregular, overlapping clearings form the playable countryside. */
export function wilderness(x: number, z: number): { bridge?: { vertical: boolean } } | null {
  const i = index(x, z)
  if (garden(i)) return null
  const warpX = x + 1.4 * Math.sin(z * 0.34) + 0.85 * Math.sin(x * 0.43 + z * 0.26)
  const warpZ = z + 1.9 * Math.cos(x * 0.29) + 0.76 * Math.cos(x * 0.43 - z * 0.6)
  if (!shapes.some(([cx, cz, w, h]) => ((warpX - cx) / w) ** 2 + ((warpZ - cz) / h) ** 2 < 1))
    return null
  if (spans.has(i)) return { bridge: spans.get(i)! }
  if (river(x, z)) return null
  const grove =
    Math.sin(x * 0.37 + z * 0.13) +
    Math.cos(z * 0.49 - x * 0.23) +
    0.62 * Math.sin(z * 0.81 + x * 0.6)
  if (grove > 1.51 || grove < -2.25) return null
  return {}
}
/** Vary the exposed ground without changing its interaction. */
export function groundTone(x: number, z: number): string {
  const v = Math.sin(x * 0.21) + Math.sin(z * 0.35 - x * 0.14) + hash(x, z, 7) * 0.7
  if (valley(x, z)) return v > 1.3 ? '#e5c88b' : v < -0.85 ? '#b8c787' : '#d7d09c'
  if (quarry(x, z)) return v > 1.2 ? '#ebbc87' : v > 0 ? '#cf8f69' : '#bd795b'
  if (z > 75 && z < 121 && x > 93) return v > 1 ? '#ddd097' : v > 0 ? '#a6b99d' : '#8ca698'
  if (z > 123 && x > 90) return v > 1 ? '#e6b56b' : v > 0 ? '#c4bd72' : '#9bab60'
  return v > 1.45 ? '#e3c284' : v < -0.7 ? '#a5bd7d' : '#c1c58a'
}

export const layout: Record<StoryScene['id'], readonly [number, number, number, number]> = {
  'upstream-steps': [18, 59, 1, 5],
  'split-bank': [45, 55, 5, 3],
  'old-ferry': [51, 31, 5, 3],
  'driftwood-bank': [81, 17, 4, 5],
  'reed-camp': [78, 46, 5, 4],
  'blockade-pass': [101, 87, 5, 4],
  'northwest-bridge': [132, 60, 5, 5],
  'tower-landing': [184, 49, 4, 3],
  'north-road': [167, 107, 2, 4],
  camp: [143, 151, 4, 3],
  approach: [107, 147, 6, 2],
  trail: [83, 119, 6, 5],
  awakening: [53, 122, 3, 3],
  'quarry-yard': [185, 133, 4, 2],
  'quarry-passage': [177, 168, 3, 2],
  'quarry-machine': [135, 175, 4, 1],
}

/** A stepped copper basin wraps around the south-eastern workings. */
export function quarry(x: number, z: number): boolean {
  return (x > 164 && z >= 121) || (x > 120 && z >= 168)
}
/** Terraces rise one small step at a time across the ridge and around the quarry. */
export function relief(x: number, z: number): number {
  const hill = Math.max(0, 1 - Math.hypot((x - 113) / 28, (z - 98) / 20))
  const pit = Math.max(0, 1 - Math.abs(Math.hypot(x - 176, z - 151) - 17) / 13)
  return Math.floor(Math.max(9 * hill, 7 * pit)) * 0.19
}
