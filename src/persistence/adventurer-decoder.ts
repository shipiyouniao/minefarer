import { decodeBook } from './pastimes.js'
import { cottage, furnishings } from '../game/house.js'
import { species } from '../game/ecology.js'
import { GEAR, gear } from '../game/adventurer.js'
import type { Adventurer, GearId } from '../types/adventurer.js'
import type { JsonObjectReader } from './json-reader.js'

/** Armor and weapons are catalog IDs. Arbitrary stats and duplicate slot effects are ignored. */
export function decodeAdventurer(
  o: JsonObjectReader | null | undefined,
  rescued = false,
): Adventurer | null {
  if (!o) return null
  const letter = o.string('letter')
  const saved = rescued ? o.string('keel') : null
  const keel =
    saved === 'heard-fisher' ||
    saved === 'heard-yard' ||
    saved === 'both' ||
    saved === 'ferry' ||
    saved === 'school' ||
    saved === 'delivered' ||
    saved === 'stitched'
      ? saved
      : undefined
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
  const pastimes = o.child('pastimes')
  const room = o.child('house')
  const crop = room?.number('radishes') ?? 0
  const choices = furnishings(keel)
  const decor = room?.array('decor') ?? []
  const extended = room?.value('extended') === true
  const house = room
    ? {
        extended,
        decor: cottage.decor.map((fallback, i) => {
          const piece = choices.find((id) => decor[i] === id)
          // A single keepsake can occupy only one accessible alcove.
          if (piece === 'first-bell' || piece === 'seven-sails') {
            if ((!extended && i >= 4) || decor.indexOf(piece) !== i) return fallback
          }
          return piece ?? fallback
        }),
        planted: cottage.planted.map((_, i) => {
          const n = room.array('planted')?.[i]
          return typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 && n <= 8640000000000000
            ? n
            : 0
        }),
        radishes: Number.isSafeInteger(crop) ? Math.min(999, Math.max(0, crop)) : 0,
      }
    : null
  return {
    ...(keel ? { keel } : {}),
    ...(letter === 'letter' ||
    letter === 'returned' ||
    letter === 'mail' ||
    letter === 'supper' ||
    letter === 'missed' ||
    letter === 'late' ||
    letter === 'slept'
      ? { letter }
      : {}),
    ...(pastimes ? { pastimes: decodeBook(pastimes) } : {}),
    ...(house ? { house } : {}),
    ...(bestiary.length ? { bestiary } : {}),
    combatXP: Number.isSafeInteger(xp) ? Math.max(0, Math.min(1e8, xp)) : 0,
    forged,
    worn,
  }
}
