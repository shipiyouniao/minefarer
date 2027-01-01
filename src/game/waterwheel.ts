import { authoredPowerLayout } from './authored-power-layout.js'
import type { CurrentLane } from '../types/floor-tide.js'
import type { AuthoredPowerFloor, PowerDungeonLayout } from '../types/floor-power.js'

/** The axle is hollow. Arm A drives the west gallery, arm B the east. The upper
 * clutch has to be fed in turn from both sides of each split gear. */
export const MILL_FLOORS: readonly AuthoredPowerFloor[] = [
  {
    rows: [
      '#############################',
      '######*.......#..*.*.*.######',
      '######...*....#.E..*...######',
      '###......#...*#....#......###',
      '###.....*#..**#....#.*..*.###',
      '#**.*..##.....#*..*.##....**#',
      '######.##.....#.....##.######',
      '#*.....##..#######..##......#',
      '#..##..##.*#######..##.*##*.#',
      '#.*##..##.*#######..##*.##.*#',
      '#..##.##...#######*..##.##**#',
      '#..##..*...#######*.....##..#',
      '#..##..***.#######......##.*#',
      '#..*.......#######..........#',
      '#......*#############....*..#',
      '#.....#.#*.#######..#.#....*#',
      '#.......#...........#.*.....#',
      '#.....#.#....*......#.#.....#',
      '###...*.........*.......*.###',
      '###.*...#.......*...#...*.###',
      '######..#...*...*..*#*.######',
      '######..#.....S...*.#..######',
      '#############################',
    ],
    power: {
      purpose: 'drainage',
      junctions: [{ index: 536, input: null, selected: null }],
      receivers: [
        { index: 97, input: { junction: 536, branch: 0 }, recorded: false },
        { index: 105, input: { junction: 536, branch: 1 }, recorded: false },
      ],
      doors: [
        { index: 530, input: { junction: 536, branch: 0 } },
        { index: 542, input: { junction: 536, branch: 1 } },
      ],
    },
  },
  {
    rows: [
      '#################################',
      '######*..*#.....#..*..#.*..######',
      '######....#.....#.E...#.*..######',
      '###..#....#.....#.....#*...#..###',
      '###.......#....*#....*#*......###',
      '#*...#.##.#*..**#.....#.##.#....#',
      '#....#.#..#.....#.....#..#.#....#',
      '##.#########.#######.#########.##',
      '#..##..##....#######....##.*##..#',
      '#..##..##.**.#######.*..##.*##..#',
      '#..##.##.....#######.....##*##..#',
      '#..##...#.*..#######....#...##..#',
      '#..##...#....#######.*..#..*##..#',
      '#*.##.###.#############.###*##..#',
      '#..##........#######*.......##..#',
      '#*.##..*.....#######**..**..##..#',
      '#..##.......*#######*.......##..#',
      '#...*....*.*.#######*.*.........#',
      '#...**...*#############.........#',
      '#.......*.#..#######..#...**....#',
      '#.......**#*...*......#.........#',
      '#....*..*.#.*........*#*........#',
      '###*.........................*###',
      '###.......#.**...*...*#....*..###',
      '######*...#.......*...#*...######',
      '######..*.#.....S.....#*.*.######',
      '#################################',
    ],
    power: {
      purpose: 'drainage',
      junctions: [
        { index: 742, input: null, selected: null },
        { index: 534, input: { junction: 742, branch: 0 }, selected: null },
        { index: 554, input: { junction: 742, branch: 1 }, selected: null },
      ],
      receivers: [
        { index: 135, input: { junction: 534, branch: 0 }, recorded: false },
        { index: 112, input: { junction: 534, branch: 1 }, recorded: false },
        { index: 161, input: { junction: 554, branch: 0 }, recorded: false },
        { index: 118, input: { junction: 554, branch: 1 }, recorded: false },
      ],
      doors: [
        { index: 736, input: { junction: 742, branch: 0 } },
        { index: 233, input: { junction: 534, branch: 0 } },
        { index: 243, input: { junction: 534, branch: 1 } },
        { index: 438, input: { junction: 534, branch: 1 } },
        { index: 748, input: { junction: 742, branch: 1 } },
        { index: 261, input: { junction: 554, branch: 0 } },
        { index: 251, input: { junction: 554, branch: 1 } },
        { index: 452, input: { junction: 554, branch: 1 } },
      ],
    },
  },
]

const UPPER_CLUES: readonly number[] = [431, 497, 816]

/** The galleries share one axle. A held gallery is safe from both the primary
 * switch and its smaller selectors. The lower wheel moves across, the upper along. */
export function wheelLayout(floor: number): PowerDungeonLayout {
  const chart = MILL_FLOORS[floor - 1]
  if (!chart) throw new RangeError('Unknown wheel')
  const room = authoredPowerLayout(chart)
  const { width, height } = room.game.config
  const split = Math.floor(width / 2)
  const fixed = new Set([
    room.entrance,
    room.exit,
    ...room.walls,
    ...chart.power.junctions.map((j) => j.index),
    ...chart.power.receivers.map((r) => r.index),
  ])
  const lanes: CurrentLane[] = []
  const vertical = floor === 2
  const axle = chart.power.junctions[0]!.index
  for (const branch of [0, 1] as const) {
    const left = branch ? split + 1 : 1
    const right = branch ? width - 1 : split
    for (let track = vertical ? left : 1; track < (vertical ? right : height - 1); track++) {
      let cells: number[] = []
      const stop = vertical ? height - 1 : right
      for (let step = vertical ? 1 : left; step <= stop; step++) {
        const i = vertical ? step * width + track : track * width + step
        if (step === stop || fixed.has(i)) {
          if (cells.length > 1)
            lanes.push({ cells, hold: { junction: axle, branch }, direction: branch ? 1 : -1 })
          cells = []
        } else cells.push(i)
      }
    }
  }
  const lights = new Set(floor === 2 ? UPPER_CLUES : [])
  const game = {
    ...room.game,
    cells: room.game.cells.map((cell, i) =>
      lights.has(i) ? { ...cell, visibility: 'revealed' as const } : cell,
    ),
  }
  return { ...room, game, current: { lanes, cycle: 0, permutation: [] } }
}
