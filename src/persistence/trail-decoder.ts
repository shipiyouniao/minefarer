import { width, height } from '../game/wild-country.js'
import type { TrailMemory } from '../types/story.js'
import type { JsonObjectReader } from './json-reader.js'

/** Reject malformed outdoor deltas independently of the last safe story checkpoint. */
export function decodeTrail(raw: JsonObjectReader | null | undefined): TrailMemory | null {
  if (!raw) return null
  /** Only integer coordinates inside the authored world can be restored. */
  const valid = (n: number): boolean => Number.isInteger(n) && n >= 0 && n < width * height
  /** Positions are global tile IDs. Never allocate to a length taken from storage. */
  function ids(key: string): number[] | null {
    const items = raw?.array(key)
    if (!items || items.length > width * height) return null
    const result = new Set<number>()
    for (const i of items) {
      if (typeof i !== 'number' || !valid(i) || result.has(i)) return null
      result.add(i)
    }
    return [...result]
  }
  const position = raw.value('position')
  const surveyed = ids('surveyed')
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
  const mirrors = raw.array('mirrors')
  const wildlife = raw.child('wildlife')
  const clock = wildlife?.number('clock') ?? 0
  const members: [number, number, number, number, number][] = []
  for (const row of wildlife?.array('members')?.slice(0, 96) ?? []) {
    if (
      !Array.isArray(row) ||
      row.length !== 5 ||
      !row.every((x) => typeof x === 'number' && Number.isSafeInteger(x))
    )
      continue
    const [id, cell, hp, rest, heading] = row
    if (
      typeof id !== 'number' ||
      typeof cell !== 'number' ||
      typeof hp !== 'number' ||
      typeof rest !== 'number' ||
      typeof heading !== 'number'
    )
      continue
    if (
      id < 1 ||
      id > 9999 ||
      (!valid(cell) && cell !== -1) ||
      hp < 0 ||
      hp > 999 ||
      rest < 0 ||
      rest > 300 ||
      heading < 0 ||
      heading > 3
    )
      continue
    members.push([id, cell, hp, rest, heading])
  }
  const stamina = raw.number('stamina') ?? 0
  const flaggedByHero = wildlife?.array('hostile') ?? []
  const escaped = wildlife?.array('disengaged') ?? []
  const disengaged = members.filter(([id, , hp]) => hp && escaped.includes(id)).map(([id]) => id)
  const hostile = members.filter(([id, , hp]) => hp && flaggedByHero.includes(id)).map(([id]) => id)
  return {
    ...(surveyed?.length && surveyed.length <= (width * height) / 16 ? { surveyed } : {}),
    ...(Number.isInteger(stamina) && stamina > 0 && stamina < 120 ? { stamina } : {}),
    ...(mirrors &&
    mirrors.length === 3 &&
    mirrors.every((m) => typeof m === 'number' && Number.isInteger(m) && m >= 0 && m < 32)
      ? { mirrors: mirrors as number[] }
      : {}),
    position,
    revealed,
    flagged,
    triggered,
    opened,
    lights,
    winches,
    health,
    ...(wildlife
      ? {
          wildlife: {
            clock: valid(clock) ? clock : 0,
            members,
            ...(disengaged.length ? { disengaged } : {}),
            ...(hostile.length ? { hostile } : {}),
          },
        }
      : {}),
  }
}
