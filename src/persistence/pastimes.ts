import type { JsonObjectReader } from './json-reader.js'
import type { Pastimes, Fish, Dish } from '../types/pastimes.js'
import { errands, fishIds, dishIds, tools } from '../game/pastimes.js'

/** A partial checkpoint can never award a tool early, duplicate XP or invent a recipe. */
export function decodeBook(source: JsonObjectReader): Pastimes {
  /** Never round a malformed count up into a reward. */
  const count = (n: number | null, max: number): number =>
    n !== null && Number.isSafeInteger(n) && n >= 0 && n <= max ? n : 0
  const angling = count(source.number('angling'), errands.angling.length)
  const growing = count(source.number('growing'), errands.growing.length)
  const cuisine = count(source.number('cuisine'), errands.cuisine.length)
  const rod = angling === errands.angling.length,
    hoe = growing === errands.growing.length,
    pot = cuisine === errands.cuisine.length
  const own = tools.filter((t) => {
    if (t === 'bamboo') return rod
    if (t === 'hoe') return hoe
    if (t === 'pot') return pot
    return (t === 'reel' ? rod : pot) && source.array('tools')?.includes(t)
  })
  const caught = fishIds.filter((id) => rod && source.array('caught')?.includes(id))
  const recipes = dishIds.filter(
    (id) => pot && (id === 'soup' || source.array('recipes')?.includes(id)),
  )
  const cooked = recipes.filter((id) => source.array('cooked')?.includes(id))
  const stock: Partial<Record<Fish | Dish, number>> = {}
  const stored = source.child('stock')
  for (const k of [...caught, ...cooked]) {
    const n = count(stored?.number(k) ?? 0, 999)
    if (n) stock[k] = n
  }
  return {
    angling,
    growing,
    cuisine,
    harvests: hoe ? count(source.number('harvests'), 999) : 0,
    tools: own,
    recipes,
    caught,
    cooked,
    stock,
  }
}
