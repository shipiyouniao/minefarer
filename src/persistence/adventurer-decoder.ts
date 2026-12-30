import { species } from '../game/ecology.js'
import { GEAR, gear } from '../game/adventurer.js'
import type { Adventurer, GearId } from '../types/adventurer.js'
import type { JsonObjectReader } from './json-reader.js'

/** Armor and weapons are catalog IDs. Arbitrary stats and duplicate slot effects are ignored. */
export function decodeAdventurer(o: JsonObjectReader | null | undefined): Adventurer | null {
  if (!o) return null
  const xp = o.number('combatXP') ?? 0
  const forged = GEAR.filter((i) => o.array('forged')?.includes(i.id)).map((i) => i.id)
  const worn: GearId[] = []
  for (const id of forged)
    if (o.array('worn')?.includes(id) && !worn.some((other) => gear(id).slot === gear(other).slot))
      worn.push(id)
  // Read previously earned entries once, but never restore fixed encounter locations.
  const legacy = [
    25452, 21108, 16814, 19940, 25948, 24264, 10784, 13868, 12379, 7743, 3816, 10233, 12074,
  ]
  const known = o.array('bestiary') ?? []
  const recent = o.array('clearedDens')?.slice(0, 3) ?? []
  const bestiary = species
    .filter((d) => {
      const home = legacy[d.id - 1]
      return (
        known.includes(d.id) ||
        (home !== undefined && (known.includes(home) || recent.includes(home)))
      )
    })
    .map((d) => d.id)
  return {
    ...(bestiary.length ? { bestiary } : {}),
    combatXP: Number.isSafeInteger(xp) ? Math.max(0, Math.min(1e8, xp)) : 0,
    forged,
    worn,
  }
}
