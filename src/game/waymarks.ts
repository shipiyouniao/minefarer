import type { Sight } from '../types/countryside.js'

/** Silhouettes stand on permanent scenery, never on a mine, building, or road. */
export const landmarks: readonly Sight[] = [
  { area: 'awakening', x: 61, z: 120, kind: 'mill' },
  { area: 'trail', x: 79, z: 115, kind: 'oak' },
  { area: 'approach', x: 115, z: 98, kind: 'arch' },
  { area: 'camp', x: 128, z: 87, kind: 'bell' },
  { area: 'north-road', x: 175, z: 82, kind: 'vane' },
  { area: 'quarry-yard', x: 181, z: 105, kind: 'crane' },
  { area: 'quarry-passage', x: 152, z: 122, kind: 'crystal' },
  { area: 'quarry-machine', x: 133, z: 115, kind: 'gear' },
  { area: 'tower-landing', x: 179, z: 52, kind: 'scope' },
  { area: 'northwest-bridge', x: 124, z: 57, kind: 'ruin' },
  { area: 'blockade-pass', x: 99, z: 60, kind: 'pikes' },
  { area: 'reed-camp', x: 81, z: 40, kind: 'beacon' },
  { area: 'old-ferry', x: 44, z: 31, kind: 'wheel' },
  { area: 'driftwood-bank', x: 77, z: 23, kind: 'hulk' },
  { area: 'split-bank', x: 37, z: 54, kind: 'spire' },
  { area: 'upstream-steps', x: 13, z: 51, kind: 'willow' },
  { area: 'trail', x: 98, z: 122, kind: 'campfire' },
  { area: 'north-road', x: 148, z: 70, kind: 'viaduct' },
  { area: 'old-ferry', x: 54, z: 49, kind: 'boat' },
  { area: 'quarry-passage', x: 170, z: 107, kind: 'cart' },
  { area: 'northwest-bridge', x: 117, z: 56, kind: 'tent' },
  { area: 'tower-landing', x: 183, z: 61, kind: 'obelisk' },
]
