// Directions are north, east, south and west. A quarter turn rotates the four contacts.
const boards = [
  [6, 10, 14, 12, 5, 4, 5, 5, 7, 11, 9, 1, 3, 10, 8, 0],
  [6, 12, 6, 12, 5, 3, 9, 5, 7, 10, 12, 5, 3, 8, 3, 9],
  [6, 14, 10, 12, 5, 3, 12, 5, 3, 12, 5, 5, 2, 11, 11, 9],
]
export const contactShapes = [
  '·',
  '╵',
  '╶',
  '└',
  '╷',
  '│',
  '┌',
  '├',
  '╴',
  '┘',
  '─',
  '┴',
  '┐',
  '┤',
  '┬',
  '┼',
]
/** Rotate an actual four-terminal tile, preserving degree and the shape of every branch. */
export function rotatePin(mask: number): number {
  return ((mask << 1) | (mask >> 3)) & 15
}
/** Each commission is replayable, with a new orientation for each connector. */
export function pieces(pattern: number, seed: number): number[] {
  const data = boards[pattern]!
  return data.map((mask, i) => {
    const turns = ((seed >>> i) + 3 * i + 1) % 4
    for (let k = 0; k < turns; k++) mask = rotatePin(mask)
    return mask
  })
}
/** Signal can only reach adjacent, mutually facing contacts on the board. */
export function wired(masks: readonly number[]): Set<number> {
  const seen = new Set([0])
  for (const n of seen) {
    const mask = masks[n]!
    for (const [k, d] of [-4, 1, 4, -1].entries()) {
      const j = n + d
      if (Math.abs((j % 4) - (n % 4)) > 1 || j < 0 || j >= 16) continue
      if (mask & (1 << k) && masks[j]! & (1 << ((k + 2) % 4))) seen.add(j)
    }
  }
  return seen
}
/** No loose ends, no disconnected loops and no substituted shapes. */
export function joined(pattern: number, masks: readonly number[]): boolean {
  const grid = boards[pattern]
  if (!grid || masks.length !== 16) return false
  const circuit = wired(masks)
  return grid.every((base, i) => {
    const mask = masks[i]!
    if (!Number.isInteger(mask) || mask < 0 || mask > 15) return false
    const r = rotatePin(base)
    if (![base, r, rotatePin(r), rotatePin(rotatePin(r))].includes(mask)) return false
    if (!base) return true
    if (!circuit.has(i)) return false
    return [-4, 1, 4, -1].every(
      (d, k) =>
        !(mask & (1 << k)) ||
        (Math.abs(((i + d) % 4) - (i % 4)) <= 1 && (masks[i + d]! & (1 << ((k + 2) % 4))) !== 0),
    )
  })
}
