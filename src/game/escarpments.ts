import { index, width, height } from './wild-country.js'

/** One riser indoors or outdoors. The land and actors share the same vertical unit. */
export function stairHeight(steps: number): number {
  return steps * 0.38
}

const tiers = new Uint8Array(width * height)
export const ledges = new Set<number>()
export const ladders = new Set<number>()
export const stairs = new Map<number, number>()
export const chasm = new Set<number>()
export const highBridge = new Set<number>()

/** Cut terraces into a hill, leaving a short stairway and a second route up a timber ladder. */
function shelf(
  x: number,
  z: number,
  r: number,
  d: number,
  base: number,
  n: number,
  face: number,
): void {
  for (let v = -d; v <= d; v++)
    for (let u = -r; u <= r; u++) {
      if (Math.abs(u) + Math.abs(v) > r + d - 2) continue
      const i = index(x + u, z + v)
      tiers[i] = base + n
      ledges.add(i)
    }
  const foot = index(x - 1, z + d)
  ladders.add(foot)
  for (let j = 0; j < n; j++)
    for (const lane of [-1, 0, 1]) {
      const i = index(x + face * (r + j), z + lane)
      stairs.set(i, face)
      ledges.add(i)
      tiers[i] = base + n - j
    }
}

// The wooded lookout, two decks of the copper mine and the kite makers' bluff.
shelf(92, 131, 5, 4, 0, 6, 1)
shelf(190, 151, 8, 7, 0, 5, -1)
shelf(190, 149, 3, 3, 5, 4, -1)
shelf(25, 38, 6, 4, 0, 6, 1)

// The old ridge road crosses a single deep cut. The board continues at both abutments.
for (let z = 75; z <= 103; z++)
  for (let x = 120; x <= 166; x++) {
    const distance = Math.hypot((x - 143) / 1.55, z - 89)
    const h = Math.min(6, Math.max(0, Math.ceil(14 - distance)))
    if (!h) continue
    const i = index(x, z)
    tiers[i] = h
    ledges.add(i)
  }
for (let z = 81; z <= 97; z++) {
  const half = Math.round(6 + 10 * Math.sin(((z - 81) * Math.PI) / 16))
  for (let x = 143 - half; x <= 143 + half; x++) {
    const i = index(x, z)
    if (x === 143 || x === 144) {
      highBridge.add(i)
      tiers[i] = 6
      ledges.add(i)
    } else chasm.add(i)
  }
}

/** Use the same topology for walking, approach, flood fill, chording and mine clues. */
export function connected(a: number, b: number): boolean {
  if (chasm.has(a) || chasm.has(b)) return false
  if (!tiers[a] && !tiers[b]) return true
  if (Math.abs(tiers[a]! - tiers[b]!) <= 1) return true
  return Math.abs(a - b) === width && ladders.has(Math.min(a, b))
}

/** Height above the local rock bed, in world units. */
export function shelfHeight(i: number): number {
  return stairHeight(tiers[i] ?? 0)
}
