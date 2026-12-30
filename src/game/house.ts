import type { Decoration, House, HouseAction } from '../types/town.js'
import type { StoryProgress } from '../types/story.js'
import { width, index } from './wild-country.js'

export const cottageX = 104,
  cottageZ = 30
export const extensionCost = 450
export const cropTime = 60000
const standard: readonly Decoration[] = ['empty', 'desk', 'cabinet', 'vase', 'bed']
/** Each family makes one keepsake. The player can move it between alcoves. */
export function furnishings(keel?: import('../types/adventurer.js').Keel): readonly Decoration[] {
  if (keel === 'delivered') return [...standard, 'first-bell']
  if (keel === 'stitched') return [...standard, 'seven-sails']
  return standard
}
export const cottage: House = {
  extended: false,
  decor: ['bed', 'desk', 'empty', 'vase', 'empty', 'empty'],
  planted: [0, 0, 0, 0],
  radishes: 0,
}
// Perimeter alcoves keep the entrance and all walkways open after moving furniture.
export const alcoves = [-2 + width, 2 + width, -2, 2, -2 * width - 2, -2 * width + 2]

/** The first restored channel brings up the timber for the house. */
export function hasCottage(progress: StoryProgress): boolean {
  return progress.facts?.includes('ferry-channel-cleared') === true
}

/** Crops ripen even while playing a different stage or away from the browser. */
export function ripeness(planted: number, now: number): 'bare' | 'growing' | 'ready' {
  return !planted ? 'bare' : now < planted || now - planted >= cropTime ? 'ready' : 'growing'
}

/** A single mutation produces both sides of a transaction, including the carpenter's fee. */
export function improve(
  p: StoryProgress,
  money: number,
  a: HouseAction,
  now: number,
): House | null {
  if (!hasCottage(p)) return null
  const home = p.hero?.house ?? cottage
  if (a.type === 'extend')
    return !home.extended && money >= extensionCost ? { ...home, extended: true } : null
  if (a.type === 'eat')
    return home.radishes && p.trail && p.trail.health < 3
      ? { ...home, radishes: home.radishes - 1 }
      : null
  if (a.type === 'plot') {
    const at = p.trail?.position
    if (!p.hero?.pastimes?.tools.includes('hoe') || p.campId !== 'reed-camp' || at == null)
      return null
    const x = (at % width) - cottageX,
      z = Math.floor(at / width) - cottageZ
    if (
      !(Math.abs(x) <= 2 && Math.abs(z) <= 2) &&
      !(z === 3 && x === 0) &&
      !(z === 4 && [1, 2].includes(Math.abs(x)))
    )
      return null
  }
  if (!Number.isInteger(a.slot) || a.slot < 0) return null
  if (a.type === 'place') {
    const decor = [...home.decor]
    if (
      a.slot >= (home.extended ? 6 : 4) ||
      !Number.isInteger(a.slot) ||
      a.slot < 0 ||
      !furnishings(p.hero?.keel).includes(a.piece) ||
      decor[a.slot] === a.piece
    )
      return null
    if (p.trail?.position === index(cottageX, cottageZ) + alcoves[a.slot]!) return null
    if (a.piece === 'seven-sails' || a.piece === 'first-bell') {
      const before = decor.indexOf(a.piece)
      if (before >= 0) decor[before] = 'empty'
    }
    decor[a.slot] = a.piece
    return { ...home, decor }
  }
  const planted = [...home.planted]
  const time = planted[a.slot]
  if (time === undefined || !Number.isSafeInteger(now) || now < 1) return null
  if (!time) {
    planted[a.slot] = now
    return { ...home, planted }
  }
  if (ripeness(time, now) !== 'ready' || home.radishes >= 999) return null
  planted[a.slot] = 0
  return { ...home, planted, radishes: home.radishes + 1 }
}
