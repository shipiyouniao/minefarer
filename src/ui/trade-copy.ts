import type { Language } from '../types/localization.js'
import type { Craft, Dish, Tool, Fish, Spot } from '../types/pastimes.js'
import { message } from '../i18n.js'
import { fishIds, dishIds, tools, waters, crafts } from '../game/pastimes.js'

/** Content orders are shared by the map, journal and tradespeople. */
export function label(l: Language, k: Fish | Dish | Tool | Spot | Craft): string {
  if (fishIds.some((f) => f === k))
    return message(l, 'field.fishNames').split('|')[fishIds.findIndex((f) => f === k)]!
  if (dishIds.some((d) => d === k))
    return message(l, 'field.kitchenNames').split('|')[dishIds.findIndex((d) => d === k)]!
  if (tools.some((t) => t === k))
    return message(l, 'field.workTools').split('|')[tools.findIndex((t) => t === k)]!
  if (crafts.some((c) => c === k))
    return message(l, 'field.jobTitles').split('|')[crafts.findIndex((c) => c === k)]!
  return message(l, 'field.ponds').split('|')[waters.findIndex((s) => s.id === k)]!
}
/** Each first cooking changes the traveler's stats once. */
export function bonus(l: Language, k: Dish): string {
  return message(l, 'field.firstDish').split('|')[dishIds.indexOf(k)]!
}
/** The final entry is a lead for using the newly acquired tool. */
export function clue(l: Language, k: Craft, step: number): string {
  return (
    k === 'angling'
      ? message(l, 'field.anglerClues')
      : k === 'growing'
        ? message(l, 'field.growClues')
        : message(l, 'field.chefClues')
  ).split('|')[step]!
}
