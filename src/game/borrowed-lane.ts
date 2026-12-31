import type { DungeonLayout } from '../types/dungeon-generation.js'
import type { Expedition } from '../types/variants.js'
import { buildCausewayChart } from './causeway-layout.js'

/** Each digit is a tread, dots are open water. Parallel quays never touch across a cliff. */
const tiers = [
  '.......................................',
  '.......000.......2333..................',
  '......000000.....2333.....66666...6666.',
  '......000000..0012333.....66666...6666.',
  '......000000..0012333.....66666...6666.',
  '....00000000..001233333...6666......6..',
  '....00000000..001233333...666666....66.',
  '....00000.......1233333...666666....66.',
  '....00000.......1233333...666666....66.',
  '..0000000.......1..33.....666666....66.',
  '.000000..0000...1..33........55....666.',
  '.000000..0000............444444....666.',
  '.000000..0000............333333....666.',
  '..00000..0000..0123333..3333333....666.',
  '..00000...000..0123333.............666.',
  '..........000..0123333333..........66..',
  '..........000..0123333333..33333...66..',
  '...0000........0123333333..33333...66..',
  '...0000........0123........33333.......',
  '...0000........0123.........3333.......',
  '..0000000......0123...3333..3333.......',
  '..0000000......0123...3333333333.......',
  '..00000000000..0123...3333333333.......',
  '..00000000000...1233..3333333333.......',
  '..00000000000...1233..3333333333.......',
  '..00000000000.........3333333..........',
  '..0000000.............3333333..........',
  '....0000.................333...........',
  '.......................................',
]
const width = tiers[0]!.length
/** Stable coordinates shared by the level, performance and replay. */
const cell = (x: number, z: number): number => z * width + x
export const moorings = [cell(3, 11), cell(27, 25)]
export const yard = cell(30, 8)
// One cross-section of the four-tile channel. Any of these spans reaches the mill.
const flume = [6, 7, 8, 9].map((z) => cell(33, z))
const mines = [
  87, 98, 106, 107, 113, 114, 124, 134, 137, 162, 165, 173, 182, 183, 184, 212, 215, 238, 243, 262,
  277, 293, 294, 302, 304, 309, 318, 319, 338, 339, 340, 388, 395, 420, 430, 431, 457, 465, 473,
  478, 479, 498, 510, 511, 513, 542, 544, 563, 581, 595, 597, 600, 604, 605, 608, 683, 684, 691,
  707, 717, 720, 731, 733, 744, 745, 797, 804, 808, 810, 827, 841, 849, 865, 868, 874, 882, 904,
  906, 908, 923, 925, 959, 964, 977, 984, 1059,
]
const clues = [
  512, 848, 834, 835, 836, 837, 997, 998, 606, 480, 441, 440, 434, 46, 85, 86, 104, 105, 108, 112,
  128, 131, 146, 147, 153, 164, 167, 170, 185, 186, 191, 206, 209, 224, 240, 245, 248, 260, 261,
  263, 264, 265, 270, 303, 310, 329, 330, 333, 341, 342, 343, 348, 354, 357, 380, 381, 382, 387,
  396, 399, 406, 409, 410, 426, 432, 435, 438, 464, 466, 474, 477, 504, 509, 516, 519, 522, 523,
  524, 525, 526, 527, 528, 531, 534, 535, 536, 537, 543, 549, 550, 551, 552, 558, 561, 583, 596,
  634, 636, 639, 641, 648, 651, 652, 653, 654, 659, 666, 667, 668, 669, 685, 686, 687, 690, 729,
  802, 803, 805, 846, 870, 873, 916, 919, 927, 955, 958, 1000, 1002,
]

/** Landing clues, caches and bends are authored together. */
export function borrowedLane(): DungeonLayout {
  const islands: [number, number, number, number][] = []
  const levels = tiers.flatMap((row, z) => {
    for (const strip of row.matchAll(/\d+/g)) islands.push([strip.index, z, strip[0].length, 1])
    return Array.from(row, (ch) => (ch === '.' ? -1 : Number(ch)))
  })
  const layout = buildCausewayChart({
    width,
    height: tiers.length,
    islands,
    entrance: cell(5, 24),
    exit: cell(36, 3),
    mines,
    clues,
    treasures: [cell(11, 15), cell(18, 2), cell(36, 16), cell(28, 3)],
    long: false,
  })
  return { ...layout, causeway: { ...layout.causeway!, lane: { levels, moorings, yard, flume } } }
}

/** Both skiffs must be away before the boatbuilder lends her plank. */
export function releaseSkiffs(run: Expedition): Expedition {
  const floor = run.causeway
  if (
    !floor?.lane ||
    floor.planks.length > 1 ||
    !floor.lane.moorings.every((i) => run.travelled.includes(i))
  )
    return run
  return {
    ...run,
    causeway: {
      ...floor,
      planks: [...floor.planks, { length: 4, position: { kind: 'shore', index: floor.lane.yard } }],
    },
  }
}
