import type { Dish, Pastimes } from '../types/pastimes.js'
import type { Expedition } from '../types/variants.js'
import type { Adventurer } from '../types/adventurer.js'
import { dishIds } from './pastimes.js'

export const recovery: Readonly<Record<Dish, number>> = { soup: 4, grill: 3, pickle: 2, feast: 6 }

/** Food goes with the selected traveler. Other saves and unlearned recipes are never eligible. */
export function packed(book: Pastimes | undefined): readonly Dish[] {
  return dishIds.filter((dish) => book?.cooked.includes(dish) && (book.stock[dish] ?? 0) > 0)
}
/** Inventory costs are applied only once to the shared save, never by journal replay. */
export function unpack(hero: Adventurer | undefined, dish: Dish): Adventurer | null {
  const b = hero?.pastimes
  if (!hero || !b || !packed(b).includes(dish)) return null
  return { ...hero, pastimes: { ...b, stock: { ...b.stock, [dish]: b.stock[dish]! - 1 } } }
}
/** One portion per floor. Do not use food on the puzzle-only convoy or on a fallen traveler. */
export function canDine(run: Expedition, dish: Dish): boolean {
  if (
    (run.phase !== 'boss' && run.phase !== 'exploring') ||
    run.meal ||
    run.convoy ||
    run.health <= 0
  )
    return false
  if (run.health < run.maxHealth) return true
  if (dish === 'soup' || dish === 'feast') return run.shields < 2
  if (dish === 'pickle') return run.probes < 4 && run.phase === 'exploring'
  return run.scans < 4 && run.phase === 'exploring'
}
/** A meal is an inventory action. It leaves the guardian's clock, targeting and enemy intent untouched. */
export function dine(run: Expedition, dish: Dish): Expedition {
  if (!canDine(run, dish)) return run
  const exploring = run.phase === 'exploring'
  return {
    ...run,
    meal: dish,
    steps: run.steps + 1,
    health: Math.min(run.maxHealth, run.health + recovery[dish]),
    shields: Math.min(2, run.shields + Number(dish === 'soup' || dish === 'feast')),
    probes: Math.min(4, run.probes + Number(exploring && dish === 'pickle')),
    scans: Math.min(4, run.scans + Number(exploring && dish === 'grill')),
  }
}
