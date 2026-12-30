import { dens } from '../game/wildlife.js'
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
  const ids = o.array('clearedDens')?.slice(0, 3) ?? []
  const clearedDens = [
    ...new Set(dens.filter((d) => ids.includes(d.home)).map((d) => d.home)),
  ].sort((a, b) => ids.indexOf(a) - ids.indexOf(b))
  // Recent clears from older builds also count as confirmed kills.
  const known = o.array('bestiary') ?? []
  const bestiary = dens
    .filter((d) => known.includes(d.home) || clearedDens.includes(d.home))
    .map((d) => d.home)
  return {
    ...(bestiary.length ? { bestiary } : {}),
    ...(clearedDens.length ? { clearedDens } : {}),
    combatXP: Number.isSafeInteger(xp) ? Math.max(0, Math.min(1e8, xp)) : 0,
    forged,
    worn,
  }
}
