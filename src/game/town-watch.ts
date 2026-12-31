import { index, width } from './wild-country.js'
import { steps } from './countryside.js'
import type { Countryside } from './countryside.js'
import type { Animal, GuardShot } from '../types/wildlife.js'

// Posts stand beside the road, so the entrance remains wide enough to run past a pursuit.
export const sentries = [
  index(125, 142),
  index(125, 132),
  index(161, 124),
  index(142, 168),
  index(57, 46),
  index(82, 68),
  index(57, 59),
  index(110, 48),
]

/** Arrows cannot pass through buildings, blocked squares, unexplored ground or cliff faces. */
function lineOfFire(
  land: Countryside,
  post: number,
  to: number,
  visible: (n: number) => boolean,
): boolean {
  const x = post % width,
    z = Math.floor(post / width)
  const dx = (to % width) - x,
    dz = Math.floor(to / width) - z
  const length = Math.max(Math.abs(dx), Math.abs(dz))
  if (!length || dx * dx + dz * dz > 36) return false
  let previous = post
  for (let j = 1; j <= length; j++) {
    const n = index(x + Math.round((dx * j) / length), z + Math.round((dz * j) / length))
    const tile = land.cells[n]
    if (!tile || !visible(n) || tile.plot?.blocked || tile.plot?.shop || tile.place || tile.site)
      return false
    if (
      !steps(previous).includes(n) &&
      !steps(previous).some((m) => {
        const c = land.cells[m]
        return (
          c && visible(m) && !c.plot?.blocked && !c.plot?.shop && !c.place && steps(m).includes(n)
        )
      })
    )
      return false
    previous = n
  }
  return true
}

/** One guard per threat and one arrow per guard. Peaceful animals keep foraging. */
export function guardVolley(
  land: Countryside,
  animals: readonly Animal[],
  visible: (n: number) => boolean,
): GuardShot[] {
  const shots: GuardShot[] = []
  for (const post of sentries) {
    if (!visible(post)) continue
    const target = animals.find(
      (a) =>
        a.hp &&
        (a.hostile || a.beast === 'fox' || a.beast === 'ray') &&
        !shots.some((s) => s.animal === a.id) &&
        lineOfFire(land, post, a.position, visible),
    )
    if (target) shots.push({ post, animal: target.id, cell: target.position })
  }
  return shots
}
