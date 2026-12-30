import type { TrailMemory } from '../types/story.js'
import type { JsonObjectReader } from './json-reader.js'

/** Reject malformed outdoor deltas independently of the last safe story checkpoint. */
export function decodeTrail(raw: JsonObjectReader | null | undefined): TrailMemory | null {
  if (!raw) return null
  /** Only integer coordinates inside the authored world can be restored. */
  const valid = (n: number): boolean => Number.isInteger(n) && n >= 0 && n < 208 * 144
  /** Positions are global tile IDs. Never allocate to a length taken from storage. */
  function ids(key: string): number[] | null {
    const items = raw?.array(key)
    if (!items || items.length > 208 * 144) return null
    const result = new Set<number>()
    for (const i of items) {
      if (typeof i !== 'number' || !valid(i) || result.has(i)) return null
      result.add(i)
    }
    return [...result]
  }
  const position = raw.value('position')
  const revealed = ids('revealed'),
    flagged = ids('flagged'),
    triggered = ids('triggered'),
    opened = ids('opened')
  const lights = raw.number('lights') ?? -1,
    winches = raw.number('winches') ?? -1,
    health = raw.number('health') ?? -1
  if (
    !revealed ||
    !flagged ||
    !triggered ||
    !opened ||
    opened.length > 64 ||
    (position !== null && (typeof position !== 'number' || !valid(position))) ||
    !valid(lights) ||
    lights > 31 ||
    !valid(winches) ||
    winches > 3 ||
    !valid(health) ||
    health < 1 ||
    health > 3
  )
    return null
  const flags = new Set(flagged)
  if (triggered.some((i) => !flags.has(i)) || revealed.some((i) => flags.has(i))) return null
  return { position, revealed, flagged, triggered, opened, lights, winches, health }
}
